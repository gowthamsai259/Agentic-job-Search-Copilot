from __future__ import annotations

import json
import logging
import threading
import time

import pika

from .config import get_settings
from .tasks import HANDLERS, ingest_jobs

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("worker")

TASKS_QUEUE = "job_copilot.tasks"
DLQ = "job_copilot.tasks.dead"


def _connect() -> pika.BlockingConnection:
    settings = get_settings()
    params = pika.URLParameters(settings.rabbitmq_url)
    params.heartbeat = 60
    params.blocked_connection_timeout = 300
    return pika.BlockingConnection(params)


def _declare(channel) -> None:
    channel.exchange_declare(exchange="dlx", exchange_type="direct", durable=True)
    channel.queue_declare(queue=DLQ, durable=True)
    channel.queue_bind(queue=DLQ, exchange="dlx", routing_key=DLQ)
    channel.queue_declare(
        queue=TASKS_QUEUE,
        durable=True,
        arguments={
            "x-dead-letter-exchange": "dlx",
            "x-dead-letter-routing-key": DLQ,
        },
    )


def _scheduler() -> None:
    """Periodically enqueue a full ingestion run."""
    settings = get_settings()
    while True:
        try:
            conn = _connect()
            ch = conn.channel()
            _declare(ch)
            ch.basic_publish(
                exchange="",
                routing_key=TASKS_QUEUE,
                body=json.dumps({"type": "ingest"}),
                properties=pika.BasicProperties(delivery_mode=2),
            )
            conn.close()
            logger.info("Scheduled ingestion task enqueued")
        except Exception as exc:
            logger.warning("Scheduler enqueue failed: %s", exc)
        time.sleep(settings.ingestion_interval_seconds)


def _on_message(ch, method, _props, body) -> None:
    try:
        msg = json.loads(body)
        task_type = msg.get("type", "ingest")
        handler = HANDLERS.get(task_type)
        if not handler:
            logger.warning("Unknown task type: %s", task_type)
            ch.basic_ack(delivery_tag=method.delivery_tag)
            return
        logger.info("Processing task: %s", task_type)
        handler(msg)
        ch.basic_ack(delivery_tag=method.delivery_tag)
    except Exception as exc:
        logger.exception("Task failed, sending to DLQ: %s", exc)
        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)


def main() -> None:
    logger.info("Ingestion worker starting up")
    # Seed an initial ingestion so the system has data on first boot.
    try:
        ingest_jobs()
    except Exception as exc:
        logger.warning("Initial ingestion failed (will retry on schedule): %s", exc)

    threading.Thread(target=_scheduler, daemon=True).start()

    while True:
        try:
            conn = _connect()
            ch = conn.channel()
            _declare(ch)
            ch.basic_qos(prefetch_count=1)
            ch.basic_consume(queue=TASKS_QUEUE, on_message_callback=_on_message)
            logger.info("Worker consuming from %s", TASKS_QUEUE)
            ch.start_consuming()
        except Exception as exc:
            logger.warning("Consumer connection lost: %s; retrying in 5s", exc)
            time.sleep(5)


if __name__ == "__main__":
    main()

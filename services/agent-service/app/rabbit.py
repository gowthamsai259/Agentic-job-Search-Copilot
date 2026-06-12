"""Minimal best-effort RabbitMQ publisher for async tasks."""
from __future__ import annotations

import json
import logging

import pika

from .config import get_settings

logger = logging.getLogger("rabbit")

TASKS_QUEUE = "job_copilot.tasks"
DLQ = "job_copilot.tasks.dead"


def publish_task(task_type: str, payload: dict | None = None) -> bool:
    settings = get_settings()
    body = {"type": task_type, **(payload or {})}
    try:
        params = pika.URLParameters(settings.rabbitmq_url)
        conn = pika.BlockingConnection(params)
        ch = conn.channel()
        ch.exchange_declare(exchange="dlx", exchange_type="direct", durable=True)
        ch.queue_declare(queue=DLQ, durable=True)
        ch.queue_declare(
            queue=TASKS_QUEUE,
            durable=True,
            arguments={
                "x-dead-letter-exchange": "dlx",
                "x-dead-letter-routing-key": DLQ,
            },
        )
        ch.basic_publish(
            exchange="",
            routing_key=TASKS_QUEUE,
            body=json.dumps(body),
            properties=pika.BasicProperties(delivery_mode=2),
        )
        conn.close()
        return True
    except Exception as exc:
        logger.warning("publish_task(%s) failed: %s", task_type, exc)
        return False

# celery_app.py
from dotenv import load_dotenv
load_dotenv()

import os
import sys
from pathlib import Path
from celery import Celery

# Добавляем корень проекта в пути (на всякий случай)
sys.path.insert(0, str(Path(__file__).resolve().parent))

# Адрес Redis (localhost работает, проверено)
CELERY_BROKER_URL = os.environ.get('CELERY_BROKER_URL', 'redis://localhost:6379/0')
CELERY_RESULT_BACKEND = os.environ.get('CELERY_RESULT_BACKEND', 'redis://localhost:6379/0')

celery = Celery('generator',                    # имя приложения
                broker=CELERY_BROKER_URL,
                backend=CELERY_RESULT_BACKEND)

# Автоматически обнаруживаем задачи в generator.tasks
celery.autodiscover_tasks(['generator.tasks'])

celery.conf.update(
    task_track_started=True,
    task_serializer='json',
    result_serializer='json',
    accept_content=['json'],
    result_backend=CELERY_RESULT_BACKEND,
    broker_url=CELERY_BROKER_URL,
)
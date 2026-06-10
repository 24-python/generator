# generator/tasks.py
from celery_app import celery
from .docx_generator import TechCardGenerator
from parser.xml_parser import parse_checklist
import os
import uuid
from datetime import datetime
from pathlib import Path

@celery.task(bind=True, ignore_result=False)
def generate_tech_card_task(self, file_path: str, mode: int, user_id: int = None):
    checklist_data = parse_checklist(file_path)
    room_name = checklist_data.room_name or Path(file_path).stem
    safe_name = "".join(c for c in room_name if c.isalnum() or c in (' ', '-', '_')).strip()

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    unique_id = str(uuid.uuid4())[:8]
    output_filename = f"{safe_name}_tech_card_{timestamp}_{unique_id}.docx"
    output_path = os.path.join('tech_cards', output_filename)

    generator = TechCardGenerator()

    def progress_callback(percent):
        self.update_state(state='PROGRESS', meta={'percent': percent})

    generated_path = generator.generate(
        checklist_data,
        output_path,
        mode,
        progress_callback=progress_callback
    )

    return {
        'filename': output_filename,
        'objects': len(checklist_data.get_checked_items()),
        'download_url': f'/download/{output_filename}',
        'display_name': room_name
    }
from datetime import datetime
from database.db import db

class DatasetInfo(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    original_filename = db.Column(db.String(255), nullable=False)
    stored_filename = db.Column(db.String(255), nullable=False, unique=True)
    upload_date = db.Column(db.DateTime, default=datetime.utcnow)
    row_count_before = db.Column(db.Integer, nullable=True)
    row_count_after = db.Column(db.Integer, nullable=True)
    file_size_bytes = db.Column(db.Integer, nullable=True)
    status = db.Column(db.String(50), default='Uploaded') # Uploaded, Cleaned, Error
    
    def to_dict(self):
        return {
            'id': self.id,
            'original_filename': self.original_filename,
            'stored_filename': self.stored_filename,
            'upload_date': self.upload_date.strftime('%Y-%m-%d %H:%M:%S'),
            'row_count_before': self.row_count_before,
            'row_count_after': self.row_count_after,
            'status': self.status
        }

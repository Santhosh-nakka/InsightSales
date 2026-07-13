import os
import uuid
from werkzeug.utils import secure_filename

ALLOWED_EXTENSIONS = {'csv'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def save_uploaded_file(file, upload_folder):
    if file and allowed_file(file.filename):
        original_filename = secure_filename(file.filename)
        # Create a unique filename to avoid overwriting and ensure safety
        unique_id = str(uuid.uuid4())
        extension = original_filename.rsplit('.', 1)[1].lower()
        stored_filename = f"{unique_id}.{extension}"
        
        file_path = os.path.join(upload_folder, stored_filename)
        file.save(file_path)
        
        file_size = os.path.getsize(file_path)
        return original_filename, stored_filename, file_size
    return None, None, None

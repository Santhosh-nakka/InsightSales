from flask import Blueprint, request, jsonify, current_app, send_file
import os
import pandas as pd
from database.db import db
from database.models import DatasetInfo
from utils.file_handler import save_uploaded_file
from analytics.data_cleaner import clean_data
from analytics.insights_generator import generate_insights, get_filtered_data

api_bp = Blueprint('api', __name__)

@api_bp.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    original_filename, stored_filename, file_size = save_uploaded_file(file, current_app.config['UPLOAD_FOLDER'])
    
    if stored_filename:
        new_dataset = DatasetInfo(
            original_filename=original_filename,
            stored_filename=stored_filename,
            file_size_bytes=file_size
        )
        db.session.add(new_dataset)
        db.session.commit()
        
        return jsonify({
            'message': 'File uploaded successfully',
            'dataset_id': new_dataset.id,
            'filename': original_filename
        })
    else:
        return jsonify({'error': 'Invalid file format. Only CSV allowed.'}), 400

@api_bp.route('/clean/<int:dataset_id>', methods=['POST'])
def clean_dataset(dataset_id):
    dataset = DatasetInfo.query.get_or_404(dataset_id)
    file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], dataset.stored_filename)
    
    if not os.path.exists(file_path):
        return jsonify({'error': 'File not found on server'}), 404
        
    df, summary, success = clean_data(file_path)
    
    if success:
        dataset.row_count_before = summary['original_rows']
        dataset.row_count_after = summary['cleaned_rows']
        dataset.status = 'Cleaned'
        db.session.commit()
        return jsonify({
            'message': 'Data cleaned successfully',
            'summary': summary
        })
    else:
        dataset.status = 'Error'
        db.session.commit()
        return jsonify({'error': f'Failed to clean data: {summary}'}), 500

@api_bp.route('/insights/<int:dataset_id>', methods=['POST'])
def get_insights(dataset_id):
    dataset = DatasetInfo.query.get_or_404(dataset_id)
    file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], dataset.stored_filename)
    
    if not os.path.exists(file_path):
        return jsonify({'error': 'File not found on server'}), 404
        
    try:
        df = pd.read_csv(file_path)
        filters = request.json.get('filters', {}) if request.is_json else {}
        
        if filters:
            df = get_filtered_data(df, filters)
            
        insights, success = generate_insights(df)
        
        if success:
            return jsonify(insights)
        else:
            return jsonify({'error': f'Failed to generate insights: {insights}'}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500
        
@api_bp.route('/export/<int:dataset_id>', methods=['GET'])
def export_dataset(dataset_id):
    dataset = DatasetInfo.query.get_or_404(dataset_id)
    file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], dataset.stored_filename)
    
    if not os.path.exists(file_path):
        return jsonify({'error': 'File not found on server'}), 404
        
    return send_file(file_path, as_attachment=True, download_name=f"cleaned_{dataset.original_filename}")

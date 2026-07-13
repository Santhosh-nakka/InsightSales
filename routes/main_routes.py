from flask import Blueprint, render_template

main_bp = Blueprint('main', __name__)

@main_bp.route('/')
def index():
    return render_template('index.html')

@main_bp.route('/dashboard/<int:dataset_id>')
def dashboard(dataset_id):
    return render_template('dashboard.html', dataset_id=dataset_id)

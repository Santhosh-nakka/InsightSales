import logging
import os
from logging.handlers import RotatingFileHandler

def setup_logger(app):
    if not app.debug:
        logs_dir = os.path.join(os.path.dirname(app.config['UPLOAD_FOLDER']), 'logs')
        os.makedirs(logs_dir, exist_ok=True)
        
        file_handler = RotatingFileHandler(
            os.path.join(logs_dir, 'insightsales.log'), maxBytes=10240, backupCount=10
        )
        file_handler.setFormatter(logging.Formatter(
            '%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]'
        ))
        file_handler.setLevel(logging.INFO)
        app.logger.addHandler(file_handler)
        
        app.logger.setLevel(logging.INFO)
        app.logger.info('InsightSales startup')

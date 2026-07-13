import pandas as pd
import numpy as np
import io

def clean_data(file_path):
    """
    Cleans the uploaded sales dataset and returns the cleaned dataframe and a summary.
    """
    try:
        # Load data (handling potential encoding issues common in CSVs)
        try:
            df = pd.read_csv(file_path)
        except UnicodeDecodeError:
            df = pd.read_csv(file_path, encoding='latin1')
            
        original_row_count = len(df)
        
        # 1. Remove duplicate rows
        duplicates_removed = df.duplicated().sum()
        df.drop_duplicates(inplace=True)
        
        # 2. Handle missing values
        missing_values_handled = df.isnull().sum().sum()
        # Fill numeric NaNs with median or 0, categorical with 'Unknown'
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        categorical_cols = df.select_dtypes(exclude=[np.number]).columns
        
        for col in numeric_cols:
            df[col] = df[col].fillna(0) # or df[col].median()
        for col in categorical_cols:
            df[col] = df[col].fillna('Unknown')
            
        # 3. Convert date columns (if standard names like 'Order Date', 'Ship Date' exist)
        date_cols = [col for col in df.columns if 'date' in col.lower()]
        for col in date_cols:
            try:
                df[col] = pd.to_datetime(df[col], errors='coerce')
                # Drop rows where date couldn't be parsed
                df.dropna(subset=[col], inplace=True)
            except Exception:
                pass
                
        # 4. Remove invalid records (e.g. negative sales)
        invalid_records = 0
        if 'Sales' in df.columns:
            invalid_records += len(df[df['Sales'] < 0])
            df = df[df['Sales'] >= 0]
            
        cleaned_row_count = len(df)
        
        # Determine Data Types
        data_types = df.dtypes.astype(str).to_dict()
        
        # Save cleaned dataset over original for dashboarding, or we could save a new file
        # Here we just overwrite the uploaded file with the cleaned CSV
        df.to_csv(file_path, index=False)
        
        summary = {
            'original_rows': int(original_row_count),
            'cleaned_rows': int(cleaned_row_count),
            'duplicates_removed': int(duplicates_removed),
            'missing_values_handled': int(missing_values_handled),
            'invalid_records_removed': int(invalid_records),
            'data_types': data_types
        }
        
        return df, summary, True
    except Exception as e:
        return None, str(e), False

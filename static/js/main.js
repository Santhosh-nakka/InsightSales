document.addEventListener('DOMContentLoaded', () => {

    // File Upload Logic
    const uploadForm = document.getElementById('upload-form');
    const fileInput = document.getElementById('file-upload');
    const fileInfo = document.getElementById('file-info');
    const overlay = document.getElementById('processing-overlay');
    const processTitle = document.getElementById('process-title');
    const processMsg = document.getElementById('process-msg');
    
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                fileInfo.textContent = `Selected: ${e.target.files[0].name}`;
                fileInfo.classList.remove('hidden');
            }
        });
    }

    if (uploadForm) {
        uploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!fileInput.files.length) {
                alert('Please select a file first.');
                return;
            }

            const formData = new FormData();
            formData.append('file', fileInput.files[0]);

            // Show Overlay
            overlay.classList.remove('hidden');

            try {
                // 1. Upload File
                let response = await fetch('/api/upload', {
                    method: 'POST',
                    body: formData
                });
                let result = await response.json();

                if (!response.ok) throw new Error(result.error || 'Upload failed');
                
                const datasetId = result.dataset_id;
                
                // 2. Clean Data
                processTitle.textContent = "Cleaning Data...";
                processMsg.textContent = "Removing duplicates, handling nulls...";
                
                response = await fetch(`/api/clean/${datasetId}`, {
                    method: 'POST'
                });
                result = await response.json();
                
                if (!response.ok) throw new Error(result.error || 'Cleaning failed');
                
                // Hide Overlay, Show Summary
                overlay.classList.add('hidden');
                
                document.getElementById('sum-original').textContent = result.summary.original_rows.toLocaleString();
                document.getElementById('sum-cleaned').textContent = result.summary.cleaned_rows.toLocaleString();
                document.getElementById('sum-dupes').textContent = result.summary.duplicates_removed.toLocaleString();
                document.getElementById('sum-nulls').textContent = result.summary.missing_values_handled.toLocaleString();
                
                document.getElementById('summary-section').classList.remove('hidden');
                document.getElementById('goto-dashboard-btn').href = `/dashboard/${datasetId}`;
                
            } catch (error) {
                overlay.classList.add('hidden');
                alert(error.message);
            }
        });
    }
});

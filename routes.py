import os
import hashlib
import logging
from datetime import datetime
from flask import render_template, request, redirect, url_for, flash, jsonify
from werkzeug.utils import secure_filename
from app import app, db, allowed_file
from models import Certificate, VerificationAttempt
from blockchain import blockchain_service

logger = logging.getLogger(__name__)

@app.route('/')
def index():
    """Home page"""
    # Get recent certificates
    recent_certificates = Certificate.query.order_by(Certificate.created_at.desc()).limit(5).all()
    
    # Get blockchain info
    network_info = blockchain_service.get_network_info()
    
    return render_template('index.html', 
                         recent_certificates=recent_certificates,
                         network_info=network_info)

@app.route('/upload', methods=['GET', 'POST'])
def upload_certificate():
    """Upload and store certificate on blockchain"""
    if request.method == 'POST':
        # Check if file was uploaded
        if 'file' not in request.files:
            flash('No file selected', 'error')
            return redirect(request.url)
        
        file = request.files['file']
        
        if file.filename == '':
            flash('No file selected', 'error')
            return redirect(request.url)
        
        if file and file.filename and allowed_file(file.filename):
            try:
                # Secure the filename
                filename = secure_filename(file.filename)
                
                # Read file content for hashing
                file_content = file.read()
                
                # Calculate SHA256 hash
                file_hash = hashlib.sha256(file_content).hexdigest()
                
                # Check if hash already exists
                existing_cert = Certificate.query.filter_by(file_hash=file_hash).first()
                if existing_cert:
                    flash(f'Certificate with this content already exists (uploaded as {existing_cert.filename})', 'warning')
                    return redirect(url_for('result', cert_id=existing_cert.id))
                
                # Save file
                file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                with open(file_path, 'wb') as f:
                    f.write(file_content)
                
                # Create certificate record
                certificate = Certificate()
                certificate.filename = filename
                certificate.file_hash = file_hash
                certificate.status = 'pending'
                
                db.session.add(certificate)
                db.session.commit()
                
                # Store hash on blockchain
                flash('Uploading to blockchain...', 'info')
                blockchain_result = blockchain_service.store_hash_on_blockchain(file_hash)
                
                # Update certificate with blockchain info
                certificate.transaction_hash = blockchain_result.get('transaction_hash')
                certificate.block_number = blockchain_result.get('block_number')
                certificate.gas_used = blockchain_result.get('gas_used')
                certificate.status = blockchain_result.get('status', 'failed')
                
                db.session.commit()
                
                if blockchain_result.get('status') == 'confirmed':
                    flash('Certificate successfully stored on blockchain!', 'success')
                else:
                    flash('Failed to store on blockchain, but metadata saved locally', 'warning')
                
                return redirect(url_for('result', cert_id=certificate.id))
                
            except Exception as e:
                logger.error(f"Upload error: {e}")
                flash(f'Error processing file: {str(e)}', 'error')
                return redirect(request.url)
        else:
            flash('Invalid file type. Please upload PDF or image files.', 'error')
            return redirect(request.url)
    
    return render_template('upload.html')

@app.route('/verify', methods=['GET', 'POST'])
def verify_certificate():
    """Verify certificate against blockchain"""
    if request.method == 'POST':
        # Check if file was uploaded
        if 'file' not in request.files:
            flash('No file selected', 'error')
            return redirect(request.url)
        
        file = request.files['file']
        
        if file.filename == '':
            flash('No file selected', 'error')
            return redirect(request.url)
        
        if file and file.filename and allowed_file(file.filename):
            try:
                # Read file content and calculate hash
                file_content = file.read()
                file_hash = hashlib.sha256(file_content).hexdigest()
                
                # Check in local database first
                certificate = Certificate.query.filter_by(file_hash=file_hash).first()
                
                # Verify on blockchain
                on_blockchain = blockchain_service.verify_hash_on_blockchain(file_hash)
                
                # Record verification attempt
                verification = VerificationAttempt()
                verification.filename = secure_filename(file.filename)
                verification.file_hash = file_hash
                verification.found_on_blockchain = on_blockchain
                verification.certificate_id = certificate.id if certificate else None
                
                db.session.add(verification)
                db.session.commit()
                
                result = {
                    'file_hash': file_hash,
                    'found_locally': certificate is not None,
                    'found_on_blockchain': on_blockchain,
                    'certificate': certificate,
                    'verification': verification
                }
                
                if certificate and on_blockchain:
                    certificate.verified_at = datetime.utcnow()
                    db.session.commit()
                    flash('Certificate verified successfully!', 'success')
                elif on_blockchain:
                    flash('Certificate found on blockchain but not in local database', 'info')
                else:
                    flash('Certificate not found on blockchain', 'error')
                
                return render_template('verify.html', result=result)
                
            except Exception as e:
                logger.error(f"Verification error: {e}")
                flash(f'Error verifying file: {str(e)}', 'error')
                return redirect(request.url)
        else:
            flash('Invalid file type. Please upload PDF or image files.', 'error')
            return redirect(request.url)
    
    return render_template('verify.html')

@app.route('/result/<int:cert_id>')
def result(cert_id):
    """Show certificate details"""
    certificate = Certificate.query.get_or_404(cert_id)
    return render_template('result.html', certificate=certificate)

@app.route('/certificates')
def list_certificates():
    """List all certificates"""
    page = request.args.get('page', 1, type=int)
    certificates = Certificate.query.order_by(Certificate.created_at.desc()).paginate(
        page=page, per_page=10, error_out=False
    )
    return render_template('index.html', certificates=certificates)

@app.route('/api/status/<int:cert_id>')
def api_certificate_status(cert_id):
    """API endpoint to get certificate status"""
    certificate = Certificate.query.get_or_404(cert_id)
    return jsonify({
        'id': certificate.id,
        'filename': certificate.filename,
        'status': certificate.status,
        'transaction_hash': certificate.transaction_hash,
        'block_number': certificate.block_number,
        'created_at': certificate.created_at.isoformat() if certificate.created_at else None
    })

@app.route('/api/network-status')
def api_network_status():
    """API endpoint to get blockchain network status"""
    network_info = blockchain_service.get_network_info()
    return jsonify(network_info)

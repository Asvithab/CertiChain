document.addEventListener('DOMContentLoaded', function() {
    initializeTooltips();
    
    initializeAnimations();
    
    initializeFileUploads();
    
    initializeClipboard();
    
    initializeTheme();
});

function initializeTooltips() {
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function(tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
}

function initializeAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate-in');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    
    document.querySelectorAll('.fade-in, .fade-in-delay').forEach(el => {
        observer.observe(el);
    });
    
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

function initializeFileUploads() {
    const uploadAreas = document.querySelectorAll('.upload-area, .verify-area');
    
    uploadAreas.forEach(area => {
        const fileInput = area.querySelector('input[type="file"]');
        if (!fileInput) return;
        
        area.addEventListener('click', () => {
            if (!area.classList.contains('disabled')) {
                fileInput.click();
            }
        });
        
        area.addEventListener('dragover', (e) => {
            e.preventDefault();
            area.classList.add('dragover');
        });
        
        area.addEventListener('dragleave', (e) => {
            e.preventDefault();
            area.classList.remove('dragover');
        });
        
        area.addEventListener('drop', (e) => {
            e.preventDefault();
            area.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                fileInput.files = files;
                handleFileSelection(fileInput, files[0]);
            }
        });
        
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFileSelection(fileInput, e.target.files[0]);
            }
        });
    });
}

function handleFileSelection(input, file) {
    const area = input.closest('.upload-area, .verify-area');
    const fileInfo = document.getElementById('fileInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    
    if (!validateFile(file)) {
        return;
    }
    
    if (area) {
        area.classList.add('file-selected');
    }
    
    if (fileInfo && fileName && fileSize) {
        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);
        fileInfo.classList.remove('d-none');
    }
    
    if (fileInfo) {
        fileInfo.style.animation = 'none';
        setTimeout(() => {
            fileInfo.style.animation = 'slideInDown 0.3s ease-out';
        }, 10);
    }
}

function validateFile(file) {
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/bmp'];
    const maxSize = 16 * 1024 * 1024; 
    
    if (!allowedTypes.includes(file.type)) {
        showAlert('Invalid file type. Please upload PDF or image files.', 'danger');
        return false;
    }
    
    if (file.size > maxSize) {
        showAlert('File too large. Maximum size is 16MB.', 'danger');
        return false;
    }
    
    return true;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function initializeClipboard() {
    document.addEventListener('click', function(e) {
        if (e.target.matches('.btn[onclick*="copyToClipboard"]') || 
            e.target.closest('.btn[onclick*="copyToClipboard"]')) {
            e.preventDefault();
        }
    });
}

function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function() {
            showCopySuccess(event.target);
        }).catch(function(err) {
            console.error('Failed to copy text: ', err);
            fallbackCopyToClipboard(text);
        });
    } else {
        fallbackCopyToClipboard(text);
    }
}

function fallbackCopyToClipboard(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    textArea.style.top = "-999999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
        document.execCommand('copy');
        showCopySuccess(event.target);
    } catch (err) {
        console.error('Failed to copy text: ', err);
        showAlert('Failed to copy to clipboard', 'warning');
    }
    
    document.body.removeChild(textArea);
}

function showCopySuccess(button) {
    const btn = button.closest('button') || button;
    const originalHtml = btn.innerHTML;
    const originalClasses = btn.className;
    
    btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
    btn.className = btn.className.replace(/btn-outline-\w+/, 'btn-success');
    
    btn.style.transform = 'scale(0.95)';
    setTimeout(() => {
        btn.style.transform = 'scale(1)';
    }, 100);
    
    setTimeout(() => {
        btn.innerHTML = originalHtml;
        btn.className = originalClasses;
    }, 2000);
}

function showAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show flash-message`;
    alertDiv.role = 'alert';
    alertDiv.innerHTML = `
        <i class="fas fa-${getAlertIcon(type)} me-2"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    const container = document.querySelector('.container');
    if (container) {
        container.insertBefore(alertDiv, container.firstChild);
        
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 5000);
    }
}

function getAlertIcon(type) {
    const icons = {
        'success': 'check-circle',
        'danger': 'exclamation-circle',
        'warning': 'exclamation-triangle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}
function initializeTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
    }
    
    if (!savedTheme) {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (prefersDark) {
            document.documentElement.setAttribute('data-theme', 'dark');
        }
    }
}

let networkStatusInterval;

function startNetworkMonitoring() {
    networkStatusInterval = setInterval(updateNetworkStatus, 30000);
}

function stopNetworkMonitoring() {
    if (networkStatusInterval) {
        clearInterval(networkStatusInterval);
        networkStatusInterval = null;
    }
}

function updateNetworkStatus() {
    fetch('/api/network-status')
        .then(response => response.json())
        .then(data => {
            updateNetworkStatusDisplay(data);
        })
        .catch(error => {
            console.error('Network status update failed:', error);
        });
}

function updateNetworkStatusDisplay(data) {
    const connectionElements = document.querySelectorAll('.connection-status');
    connectionElements.forEach(element => {
        element.innerHTML = data.connected
            ? '<i class="fas fa-check-circle text-success"></i> Connected'
            : '<i class="fas fa-times-circle text-danger"></i> Disconnected';
    });
    
    const chainIdElements = document.querySelectorAll('.chain-id');
    chainIdElements.forEach(element => {
        element.textContent = data.chain_id || 'N/A';
    });
    
    const blockElements = document.querySelectorAll('.latest-block');
    blockElements.forEach(element => {
        element.textContent = data.latest_block || 'N/A';
    });
    
    const balanceElements = document.querySelectorAll('.account-balance');
    balanceElements.forEach(element => {
        element.textContent = data.balance ? `${data.balance.toFixed(4)} ETH` : '0.0000 ETH';
    });
}

function enhanceFormValidation() {
    const forms = document.querySelectorAll('form[data-validate="true"]');
    
    forms.forEach(form => {
        form.addEventListener('submit', function(e) {
            if (!form.checkValidity()) {
                e.preventDefault();
                e.stopPropagation();
                
                const firstInvalid = form.querySelector(':invalid');
                if (firstInvalid) {
                    firstInvalid.focus();
                    showAlert('Please fill in all required fields correctly.', 'warning');
                }
            }
            
            form.classList.add('was-validated');
        });
        
        const inputs = form.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            input.addEventListener('blur', function() {
                if (this.checkValidity()) {
                    this.classList.remove('is-invalid');
                    this.classList.add('is-valid');
                } else {
                    this.classList.remove('is-valid');
                    this.classList.add('is-invalid');
                }
            });
        });
    });
}

function simulateProgress(progressElement, duration = 3000, steps = 100) {
    let progress = 0;
    const increment = 100 / steps;
    const interval = duration / steps;
    
    const progressBar = progressElement.querySelector('.progress-bar');
    
    const timer = setInterval(() => {
        progress += increment + (Math.random() * increment * 0.5);
        if (progress > 100) progress = 100;
        
        if (progressBar) {
            progressBar.style.width = `${progress}%`;
            progressBar.setAttribute('aria-valuenow', Math.round(progress));
        }
        
        if (progress >= 100) {
            clearInterval(timer);
            setTimeout(() => {
                if (progressElement) {
                    progressElement.style.animation = 'fadeOut 0.5s ease-out';
                    setTimeout(() => {
                        progressElement.classList.add('d-none');
                    }, 500);
                }
            }, 1000);
        }
    }, interval);
    
    return timer;
}

function debounce(func, wait, immediate) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func(...args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func(...args);
    };
}

function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        enhanceFormValidation();
        startNetworkMonitoring();
    });
} else {
    enhanceFormValidation();
    startNetworkMonitoring();
}

window.addEventListener('beforeunload', function() {
    stopNetworkMonitoring();
});

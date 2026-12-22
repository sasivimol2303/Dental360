function togglePassword(inputId) {
    const passwordInput = document.getElementById(inputId);
    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
}

document.addEventListener('DOMContentLoaded', function() {
    const form = document.querySelector('form');
    
    form.addEventListener('submit', function(event) {
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        if (password !== confirmPassword) {
            event.preventDefault();
            const errorElement = document.getElementById('passwordError') || document.createElement('p');
            errorElement.id = 'passwordError';
            errorElement.className = 'error-message';
            errorElement.textContent = 'Passwords do not match!';
            
            if (!document.getElementById('passwordError')) {
                document.querySelector('.submit').before(errorElement);
            }
        }
    });
});
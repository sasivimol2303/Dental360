function togglePassword(fieldId) {
    const passwordField = document.getElementById(fieldId);
    const fieldType = passwordField.getAttribute('type');
    passwordField.setAttribute('type', fieldType === 'password' ? 'text' : 'password');
}

// JavaScript code
document.addEventListener('DOMContentLoaded', function () {
    const errorMessageElement = document.getElementById('errorMessage');

    // Check if the error message is present in the URL query parameters
    const urlParams = new URLSearchParams(window.location.search);
    const errorMessage = urlParams.get('error');

    // Display the error message if present
    if (errorMessage) {
        errorMessageElement.textContent = errorMessage;
    }
});
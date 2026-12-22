const dropdownToggle = document.getElementById('dropdownToggle');
const dropdownMenu = document.getElementById('dropdownMenu');


dropdownToggle.addEventListener('click', function (e) {
    e.preventDefault(); // ป้องกัน default behavior ของลิงก์
    dropdownMenu.classList.toggle('active'); // เพิ่ม/ลบคลาส active
});


// คลิกที่อื่นเพื่อปิด dropdown
document.addEventListener('click', function (e) {
    if (!dropdownToggle.contains(e.target) && !dropdownMenu.contains(e.target)) {
        dropdownMenu.classList.remove('active');
    }
});

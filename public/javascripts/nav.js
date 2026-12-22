const hamBurger = document.querySelector(".toggle-btn");
const sidebar = document.querySelector("#sidebar");

hamBurger.addEventListener("click", function () {
  sidebar.classList.toggle("expand");

  // เพิ่มเงื่อนไขเพื่อตรวจสอบสถานะของ sidebar
  const isExpanded = sidebar.classList.contains("expand");
  if (!isExpanded) {
    // หาก sidebar ไม่ได้ขยาย ให้ปิดเมนูย่อยทั้งหมด
    const dropdownToggles = document.querySelectorAll(".has-dropdown");
    dropdownToggles.forEach((toggle) => {
      toggle.setAttribute("aria-expanded", "false");
      const target = document.querySelector(toggle.getAttribute("data-bs-target"));
      target.classList.remove("show");
    });
  }
});


// const hamBurger = document.querySelector(".toggle-btn");
// const sidebar = document.querySelector("#sidebar");

// hamBurger.addEventListener("click", function () {
//   sidebar.classList.toggle("expand");

//   // เพิ่มเงื่อนไขเพื่อตรวจสอบสถานะของ sidebar
//   const isExpanded = sidebar.classList.contains("expand");
//   if (!isExpanded) {
//     // หาก sidebar ไม่ได้ขยาย ให้ปิดเมนูย่อยทั้งหมด
//     const dropdownToggles = document.querySelectorAll(".has-dropdown");
//     dropdownToggles.forEach((toggle) => {
//       toggle.setAttribute("aria-expanded", "false");
//       const target = document.querySelector(toggle.getAttribute("data-bs-target"));
//       target.classList.remove("show");
//     });
//   }
// });
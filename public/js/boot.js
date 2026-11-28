// สคริปต์สำรอง: ถ้าโมดูลหลักโหลดไม่สำเร็จ ผู้ใช้ต้องมีทางออกจากหน้า Loading
(() => {
  const showProblem = () => {
    if (window.__appStarted) return;
    const box = document.querySelector('.loading__fallback');
    if (!box) return;
    box.hidden = false;
    box.querySelector('[data-action="continue"]').hidden = true;
    box.querySelector('[data-action="retry"]').addEventListener('click', () => location.reload());
  };
  setTimeout(showProblem, 12000);
})();

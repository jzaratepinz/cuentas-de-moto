/* Updates the year in the copyright footer when the page loads. */
const copyrightYear = document.getElementById("copyright-year");
if (copyrightYear) copyrightYear.textContent = String(new Date().getFullYear());

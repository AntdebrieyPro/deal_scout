/*
  PDF PAGES: draws all the pages of a PDF inside the app, with a tool called PDF.js.
  Used by pdfViewer in pdf.js, when the app was opened from the iPhone home screen.

  Why not simply show the file in an iframe (a page inside the page)? There, an iPhone
  shows only the first page, and at the wrong size.
*/

// Where the PDF.js tool is on the internet: the tool, its helper ("worker") and its fonts
const PDFJS_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/";

// Width of a drawn page, in pixels. Large enough to stay sharp when you zoom,
// small enough for the memory of a phone.
const PAGE_PIXELS = 1800;

// Load the PDF.js tool, only once. If it fails, the next try starts again.
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PDFJS_URL + "build/pdf.min.js";
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_URL + "build/pdf.worker.min.js";
      resolve(window.pdfjsLib);
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("PDF tool could not load"));
    };
    document.head.appendChild(script);
  });
}

// Draw all the pages, one under the other.
// In: file = the PDF, box = the element that receives the pages.
async function drawPdfPages(file, box) {
  const tool = await loadPdfJs();
  const data = await file.arrayBuffer();

  // useSystemFonts: false = use the fonts of the tool, not those of the phone.
  // Why: the € of the iPhone's font is too wide, and it would cover the first digit.
  // isEvalSupported: false = never run code that could be hidden in a PDF.
  const task = tool.getDocument({
    data,
    useSystemFonts: false,
    standardFontDataUrl: PDFJS_URL + "standard_fonts/",
    isEvalSupported: false,
  });
  const pdf = await task.promise;
  for (let number = 1; number <= pdf.numPages; number++) {
    // Stop if you closed the viewer in the meantime
    if (!box.isConnected) break;
    const page = await pdf.getPage(number);
    const realWidth = page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale: PAGE_PIXELS / realWidth });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    box.appendChild(canvas);
  }

  // Free the memory used by the tool. The drawn pages stay.
  await task.destroy();
}

// Tap on a page: zoom in. Tap again: back to the full width.
// In: scroller = the area that scrolls, box = the element with the pages, e = the tap.
function zoomPdf(scroller, box, e) {
  const canvas = e.target.closest("canvas");
  if (!canvas) return;

  // Where you tapped on the page. Example: 0.5 = in the middle
  const before = canvas.getBoundingClientRect();
  const partX = (e.clientX - before.left) / before.width;
  const partY = (e.clientY - before.top) / before.height;
  box.classList.toggle("zoomed");

  // The page now has another size: scroll so that the same spot is in the middle of the screen
  const after = canvas.getBoundingClientRect();
  const screen = scroller.getBoundingClientRect();
  scroller.scrollLeft += after.left + partX * after.width - (screen.left + screen.width / 2);
  scroller.scrollTop += after.top + partY * after.height - (screen.top + screen.height / 2);
}

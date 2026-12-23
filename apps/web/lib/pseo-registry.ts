/**
 * One entry per /convert/<slug> page. Each entry feeds the page itself, its search
 * metadata and structured data, and the sitemap.
 *
 * Writing rules: plain English, only claims the code can back up, and no privacy
 * promise here, because the page layout already says it once.
 */

export interface PseoFaq {
  question: string;
  answer: string;
}

export interface PseoHowToStep {
  name: string;
  text: string;
}

export interface PseoConversionPair {
  slug: string;
  /** What people call the tool: "Merge PDF", "HEIC to JPG". Used for links, breadcrumbs and structured data. */
  name: string;
  fromFormat: string;
  toFormat: string;
  category: "image" | "video" | "audio" | "document" | "data" | "pdf";
  title: string; // Keep under 50 characters so "<title> | Switchr" stays under 60
  metaDescription: string; // Keep under 155 characters
  h1: string;
  subtitle: string;
  accept: string;
  defaultTarget: string;
  recommendedFormats: string[];
  moreFormats?: string[];
  howTo: PseoHowToStep[];
  /** When to use this tool and what to expect from the result. */
  about: string;
  faqs: PseoFaq[];
  relatedSlugs: string[];
}

const ACCEPT = {
  pdf: ".pdf,application/pdf",
  heic: ".heic,.heif,image/heic,image/heif",
  jpg: "image/jpeg,.jpg,.jpeg",
  png: "image/png,.png",
  webp: "image/webp,.webp",
  avif: "image/avif,.avif",
  svg: "image/svg+xml,.svg",
  bmp: "image/bmp,.bmp",
  gif: "image/gif,.gif",
  slides:
    ".pptx,.ppt,.ppsx,.potx,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint",
  docx: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

/** The three steps for a plain "A to B" conversion. `tip` is specific to the page. */
function convertSteps(from: string, to: string, tip: string): PseoHowToStep[] {
  return [
    { name: `Add your ${from} file`, text: "Drop it in the box above, or choose it from your device." },
    { name: `Keep ${to} selected`, text: tip },
    { name: `Download your ${to}`, text: "Press Convert, then save the finished file." },
  ];
}

export const PSEO_PAIRS: PseoConversionPair[] = [
  // ── PDF ───────────────────────────────────────────────────────────────────
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    fromFormat: "PDF",
    toFormat: "PDF",
    category: "pdf",
    title: "Merge PDF Online Free – Combine PDFs",
    metaDescription:
      "Combine several PDF files into one, in the order you choose. Free, no sign-up, and your files are never uploaded.",
    h1: "Merge PDF Online Free",
    subtitle: "Combine several PDFs into one file, in the order you choose.",
    accept: ACCEPT.pdf,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your PDFs", text: "Drop two or more files in the box above, or choose them from your device." },
      { name: "Put them in order", text: "Drag the files, or use the arrows. The top file comes first." },
      { name: "Merge and download", text: "Press Merge PDFs, then save the combined file." },
    ],
    about:
      "Use it to join a cover letter and CV, a set of invoices, or scanned pages that were saved separately. Pages are copied as they are, so text stays selectable and images keep their quality.",
    faqs: [
      {
        question: "Can I merge a password-protected PDF?",
        answer:
          "Not while it needs a password to open. Remove the password with the Unlock PDF tool first, then add the file here. PDFs that only limit printing or copying merge normally.",
      },
      {
        question: "How many PDFs can I combine?",
        answer:
          "There is no set limit. The work happens in your device's memory, so very large files may be slow or fail on a phone. If that happens, merge them in smaller groups.",
      },
      {
        question: "Will bookmarks and form fields survive?",
        answer:
          "Page content always does. Bookmarks aren't carried over, and fillable form fields may stop working, so check the merged file if you rely on them.",
      },
    ],
    relatedSlugs: ["split-pdf", "compress-pdf", "protect-pdf", "jpg-to-pdf"],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    fromFormat: "PDF",
    toFormat: "PDF",
    category: "pdf",
    title: "Split PDF Online Free – Extract Pages",
    metaDescription:
      "Pull out the pages you need, or save every page of a PDF as its own file. Free, no sign-up, and nothing is uploaded.",
    h1: "Split PDF Online Free",
    subtitle: "Pull out the pages you need, or save every page as its own PDF.",
    accept: ACCEPT.pdf,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your PDF", text: "Drop it in the box above, or choose it from your device." },
      { name: "Choose the pages", text: "Type page numbers such as 1-3, 5, or save every page separately." },
      { name: "Split and download", text: "You get one PDF with your pages, or a ZIP with one PDF per page." },
    ],
    about:
      "Handy when you only need to send one section of a long report, or want to separate a batch of scanned documents. Pages are copied without being redrawn, so nothing loses quality.",
    faqs: [
      {
        question: "How do I pick several separate pages?",
        answer:
          "Use commas and dashes together. For example, 1-3, 7, 10-12 saves pages 1, 2, 3, 7, 10, 11 and 12 into one PDF.",
      },
      {
        question: "Why do I get a ZIP file?",
        answer:
          "When you save every page separately there can be dozens of files. A ZIP keeps them in one download, numbered in page order.",
      },
      {
        question: "Does splitting change my original?",
        answer: "No. Your original PDF stays exactly as it was. The pages are saved as new files.",
      },
    ],
    relatedSlugs: ["merge-pdf", "compress-pdf", "pdf-to-jpg", "protect-pdf"],
  },
  {
    slug: "compress-pdf",
    name: "Compress PDF",
    fromFormat: "PDF",
    toFormat: "PDF",
    category: "pdf",
    title: "Compress PDF Online Free – Reduce PDF Size",
    metaDescription:
      "Make a PDF smaller for email or upload forms. Keep the text selectable, or choose the smallest size. Free, and nothing is uploaded.",
    h1: "Compress PDF Online Free",
    subtitle: "Make a PDF smaller for email and upload forms.",
    accept: ACCEPT.pdf,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your PDF", text: "Drop it in the box above, or choose it from your device." },
      { name: "Choose how to shrink it", text: "Keep the text selectable, or go for the smallest file." },
      { name: "Compare and download", text: "Check the size before and after, then save the file." },
    ],
    about:
      "Start with “Keep text selectable”. It repacks the file and its images without redrawing the pages. If the result is still too big, “Smallest file” saves each page as a picture, which suits scans best.",
    faqs: [
      {
        question: "Why did my PDF hardly shrink?",
        answer:
          "Some PDFs are already packed tightly, and photos saved as JPG can't be squeezed much further without losing detail. Try “Smallest file” and move the quality slider down.",
      },
      {
        question: "What do I lose with “Smallest file”?",
        answer:
          "Each page becomes a picture, so you can't select, search or copy the text, and links stop working. Keep your original if you may need those.",
      },
      {
        question: "Can I hit an exact size, like 2 MB?",
        answer:
          "Not automatically. Lower the quality slider, compress again and check the new size until it fits.",
      },
    ],
    relatedSlugs: ["merge-pdf", "split-pdf", "protect-pdf", "pdf-to-jpg"],
  },
  {
    slug: "protect-pdf",
    name: "Protect PDF",
    fromFormat: "PDF",
    toFormat: "PDF",
    category: "pdf",
    title: "Password Protect PDF Online Free",
    metaDescription:
      "Add a password to a PDF with 256-bit AES encryption. The text stays selectable, and neither your file nor your password is uploaded.",
    h1: "Password Protect PDF Online Free",
    subtitle: "Add a password so only people who know it can open your PDF.",
    accept: ACCEPT.pdf,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your PDF", text: "Drop it in the box above, or choose it from your device." },
      { name: "Set a password", text: "Use a long one. You can also block printing or copying." },
      { name: "Protect and download", text: "Save the locked PDF and share the password separately." },
    ],
    about:
      "Use it before emailing payslips, contracts or medical letters. The file is locked with 256-bit AES encryption. How safe it is depends on your password, so choose one that is long and hard to guess.",
    faqs: [
      {
        question: "What if I forget the password?",
        answer:
          "Nobody can recover it, including us, because it never leaves your device. Keep an unlocked copy somewhere safe.",
      },
      {
        question: "Will the locked PDF open everywhere?",
        answer:
          "It opens in current versions of Adobe Acrobat, Chrome, Edge, Firefox and Apple Preview. PDF readers from before 2010 may not support this type of encryption.",
      },
      {
        question: "Do the print and copy limits really stop people?",
        answer:
          "They are requests that most PDF apps respect, not a lock. Someone who can open the file could still get around them. The password is the real protection.",
      },
    ],
    relatedSlugs: ["unlock-pdf", "merge-pdf", "compress-pdf", "split-pdf"],
  },
  {
    slug: "unlock-pdf",
    name: "Unlock PDF",
    fromFormat: "PDF",
    toFormat: "PDF",
    category: "pdf",
    title: "Unlock PDF Online Free – Remove Password",
    metaDescription:
      "Remove the password from a PDF you can already open, plus any printing or copying limits. Free, and nothing is uploaded.",
    h1: "Unlock PDF Online Free",
    subtitle: "Remove the password from a PDF when you know what it is.",
    accept: ACCEPT.pdf,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your locked PDF", text: "Drop it in the box above, or choose it from your device." },
      { name: "Type its password", text: "Leave this empty if the PDF opens without one but blocks printing or copying." },
      { name: "Unlock and download", text: "Save a copy that opens without a password." },
    ],
    about:
      "Useful for bank statements and bills that ask for the same password every time. The pages aren't redrawn, so text stays selectable. Only unlock files you have the right to change.",
    faqs: [
      {
        question: "Can it open a PDF if I don't know the password?",
        answer: "No. This tool doesn't guess or crack passwords. Ask the person who sent the file.",
      },
      {
        question: "My PDF opens, but I can't print or copy. Will this help?",
        answer:
          "Yes. Leave the password box empty and press Unlock PDF. The copy you save has no printing or copying limits.",
      },
      {
        question: "Why does it say my password is wrong?",
        answer:
          "Passwords are case-sensitive. Banks often use a date of birth or account number in a set format, so check the email the PDF came with.",
      },
    ],
    relatedSlugs: ["protect-pdf", "merge-pdf", "split-pdf", "compress-pdf"],
  },
  {
    slug: "pdf-to-jpg",
    name: "PDF to JPG",
    fromFormat: "PDF",
    toFormat: "JPG",
    category: "pdf",
    title: "Convert PDF to JPG Online Free",
    metaDescription:
      "Save PDF pages as JPG images. One page gives you a JPG, several give you a ZIP. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert PDF to JPG Online",
    subtitle: "Turn each page of a PDF into a JPG image.",
    accept: ACCEPT.pdf,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "png", "webp"],
    howTo: convertSteps("PDF", "JPG", "JPG suits photos and sharing. Pick PNG instead for sharp text or diagrams."),
    about:
      "Good for posting a page on social media, or adding it to a slide or chat that doesn't accept PDFs. Pages are drawn at 144 DPI, which is clear on screens and fine for small prints.",
    faqs: [
      {
        question: "Do I get one image per page?",
        answer: "Yes. A one-page PDF downloads as a single JPG. Longer PDFs download as a ZIP with one numbered JPG per page.",
      },
      {
        question: "Can I convert only some of the pages?",
        answer: "Yes. The PDF to Images tool on the PDF Tools page lets you choose pages and set the resolution.",
      },
      {
        question: "Does this pull out the original photos inside the PDF?",
        answer: "No. It takes a picture of each full page, including text and margins.",
      },
    ],
    relatedSlugs: ["pdf-to-png", "jpg-to-pdf", "split-pdf", "compress-pdf"],
  },
  {
    slug: "pdf-to-png",
    name: "PDF to PNG",
    fromFormat: "PDF",
    toFormat: "PNG",
    category: "pdf",
    title: "Convert PDF to PNG Online Free",
    metaDescription:
      "Save PDF pages as sharp PNG images, ideal for text, charts and diagrams. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert PDF to PNG Online",
    subtitle: "Turn each page of a PDF into a sharp PNG image.",
    accept: ACCEPT.pdf,
    defaultTarget: "png",
    recommendedFormats: ["png", "jpg", "webp"],
    howTo: convertSteps("PDF", "PNG", "PNG keeps text and lines crisp. Pick JPG if you need smaller files."),
    about:
      "PNG doesn't blur edges the way JPG can, so choose it for documents, charts, plans and screenshots. The files are larger in return.",
    faqs: [
      {
        question: "Will the background be transparent?",
        answer: "No. Pages are drawn on white, the way they look when printed.",
      },
      {
        question: "How large are the images?",
        answer: "An A4 page becomes about 1190 × 1684 pixels. The PDF Tools page has a setting for other sizes.",
      },
      {
        question: "Why is the PNG bigger than my PDF?",
        answer: "A PDF stores text as letters and shapes. A PNG stores every pixel on the page, which takes more space.",
      },
    ],
    relatedSlugs: ["pdf-to-jpg", "png-to-pdf", "split-pdf", "compress-pdf"],
  },
  {
    slug: "jpg-to-pdf",
    name: "JPG to PDF",
    fromFormat: "JPG",
    toFormat: "PDF",
    category: "document",
    title: "Convert JPG to PDF Online Free",
    metaDescription:
      "Turn one photo or a whole set of JPGs into a single PDF, in the order you choose. Free, and nothing is uploaded.",
    h1: "Convert JPG to PDF Online",
    subtitle: "Put one or more JPG photos into a single PDF.",
    accept: ACCEPT.jpg,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your JPGs", text: "Drop one or more photos in the box above, or choose them from your device." },
      { name: "Put them in order", text: "Drag the photos, or use the arrows. Each one becomes a page." },
      { name: "Create and download", text: "Press Create PDF, then save the file." },
    ],
    about:
      "The usual way to send receipts, homework or ID photos when a form only accepts PDF. Your photos go into the PDF without being compressed again, so they look the same.",
    faqs: [
      {
        question: "What page size does it use?",
        answer: "A single photo gets a page of its own shape. Several photos are placed on A4 pages, turned to fit each photo.",
      },
      {
        question: "Can I mix JPG with other image types?",
        answer: "Use Images to PDF on the PDF Tools page. It takes JPG, PNG, WebP and iPhone HEIC photos together.",
      },
      {
        question: "The PDF is too big to upload. What now?",
        answer: "Run it through Compress PDF and choose “Smallest file”. That works well for photos.",
      },
    ],
    relatedSlugs: ["merge-pdf", "compress-pdf", "png-to-pdf", "heic-to-pdf"],
  },
  {
    slug: "png-to-pdf",
    name: "PNG to PDF",
    fromFormat: "PNG",
    toFormat: "PDF",
    category: "pdf",
    title: "Convert PNG to PDF Online Free",
    metaDescription:
      "Combine PNG screenshots, scans or graphics into one PDF, in the order you choose. Free, and nothing is uploaded.",
    h1: "Convert PNG to PDF Online Free",
    subtitle: "Put one or more PNG images into a single PDF.",
    accept: ACCEPT.png,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your PNGs", text: "Drop one or more images in the box above, or choose them from your device." },
      { name: "Put them in order", text: "Drag the images, or use the arrows. Each one becomes a page." },
      { name: "Create and download", text: "Press Create PDF, then save the file." },
    ],
    about:
      "Useful for turning a series of screenshots into one document you can email or print. Images are stored without quality loss.",
    faqs: [
      {
        question: "What happens to transparent areas?",
        answer: "They become white, because a PDF page is white.",
      },
      {
        question: "Can people copy text from my screenshots?",
        answer: "No. The words are part of the picture. This tool doesn't recognise text.",
      },
    ],
    relatedSlugs: ["jpg-to-pdf", "webp-to-pdf", "merge-pdf", "compress-pdf"],
  },
  {
    slug: "webp-to-pdf",
    name: "WebP to PDF",
    fromFormat: "WebP",
    toFormat: "PDF",
    category: "pdf",
    title: "Convert WebP to PDF Online Free",
    metaDescription:
      "Turn WebP images saved from the web into a PDF that anyone can open and print. Free, and nothing is uploaded.",
    h1: "Convert WebP to PDF Online Free",
    subtitle: "Put one or more WebP images into a single PDF.",
    accept: ACCEPT.webp,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your WebP images", text: "Drop one or more in the box above, or choose them from your device." },
      { name: "Put them in order", text: "Drag the images, or use the arrows. Each one becomes a page." },
      { name: "Create and download", text: "Press Create PDF, then save the file." },
    ],
    about:
      "Images saved from websites are often WebP, which some printers and office programs can't open. A PDF works on almost anything.",
    faqs: [
      {
        question: "Does an animated WebP work?",
        answer: "Only the first frame is used, because a PDF page can't move.",
      },
      {
        question: "Would JPG be better for me?",
        answer: "If you want to edit or post the picture, yes: use WebP to JPG. Choose PDF for printing, or to keep several images together.",
      },
    ],
    relatedSlugs: ["webp-to-jpg", "jpg-to-pdf", "png-to-pdf", "merge-pdf"],
  },
  {
    slug: "heic-to-pdf",
    name: "HEIC to PDF",
    fromFormat: "HEIC",
    toFormat: "PDF",
    category: "pdf",
    title: "Convert HEIC to PDF Online Free",
    metaDescription:
      "Turn iPhone HEIC photos into one PDF for forms, claims and applications. Free, and your photos are never uploaded.",
    h1: "Convert HEIC to PDF Online Free",
    subtitle: "Put one or more iPhone photos into a single PDF.",
    accept: ACCEPT.heic,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your iPhone photos", text: "Drop one or more HEIC files in the box above, or choose them from your device." },
      { name: "Put them in order", text: "Drag the photos, or use the arrows. Each one becomes a page." },
      { name: "Create and download", text: "Press Create PDF, then save the file." },
    ],
    about:
      "For insurance claims, rental applications and expense reports that ask for a PDF when all you have are iPhone photos. Each photo takes a few seconds to open.",
    faqs: [
      {
        question: "Does it work on Windows?",
        answer: "Yes. Your browser does the work, so you don't need Apple software or a paid video extension.",
      },
      {
        question: "Why is the PDF larger than my photos?",
        answer: "HEIC packs photos very tightly and PDF can't store that format. Use Compress PDF with “Smallest file” to bring the size down.",
      },
    ],
    relatedSlugs: ["heic-to-jpg", "jpg-to-pdf", "compress-pdf", "merge-pdf"],
  },
  {
    slug: "svg-to-pdf",
    name: "SVG to PDF",
    fromFormat: "SVG",
    toFormat: "PDF",
    category: "pdf",
    title: "Convert SVG to PDF Online Free",
    metaDescription:
      "Turn SVG logos, icons and diagrams into a PDF that is easy to share and print. Free, and nothing is uploaded.",
    h1: "Convert SVG to PDF Online Free",
    subtitle: "Put one or more SVG drawings into a PDF you can share or print.",
    accept: ACCEPT.svg,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Add your SVGs", text: "Drop one or more files in the box above, or choose them from your device." },
      { name: "Put them in order", text: "Drag the files, or use the arrows. Each one becomes a page." },
      { name: "Create and download", text: "Press Create PDF, then save the file." },
    ],
    about:
      "Good for sending a logo or diagram to someone without design software. The drawing is saved as an image at least 1600 pixels wide or tall, not as editable shapes.",
    faqs: [
      {
        question: "Can I still edit the shapes in the PDF?",
        answer: "No. Each drawing becomes a picture. To keep editable vector shapes, export the PDF from Illustrator, Figma or Inkscape.",
      },
      {
        question: "Why do my fonts look different?",
        answer: "An SVG uses fonts installed on your device. Turn text into outlines before exporting the SVG to keep its exact look.",
      },
    ],
    relatedSlugs: ["svg-to-png", "svg-to-jpg", "png-to-pdf", "merge-pdf"],
  },

  // ── Documents ─────────────────────────────────────────────────────────────
  {
    slug: "docx-to-pdf",
    name: "Word to PDF",
    fromFormat: "DOCX",
    toFormat: "PDF",
    category: "document",
    title: "Convert DOCX to PDF Online Free",
    metaDescription:
      "Turn a Word DOCX into a PDF that looks the same on every device. No Microsoft Word needed, and nothing is uploaded.",
    h1: "Convert DOCX to PDF Online",
    subtitle: "Turn a Word document into a PDF without Microsoft Word.",
    accept: ACCEPT.docx,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: convertSteps("DOCX", "PDF", "Headings, lists, tables and images are included."),
    about:
      "Best for letters, notes and simple reports. Complex layouts with columns, text boxes or unusual fonts can shift, so look through the PDF before you send it.",
    faqs: [
      {
        question: "Can I select the text in the PDF?",
        answer:
          "No. Pages are saved as images, so every language and symbol shows correctly. If you need selectable text, for example for a CV that software will read, use Save as PDF in Word or Google Docs.",
      },
      {
        question: "Does it work with old .doc files?",
        answer: "No, only .docx. Open the .doc in Word, Google Docs or LibreOffice and save it as .docx first.",
      },
    ],
    relatedSlugs: ["docx-to-txt", "pptx-to-pdf", "merge-pdf", "protect-pdf"],
  },
  {
    slug: "docx-to-txt",
    name: "Word to TXT",
    fromFormat: "DOCX",
    toFormat: "TXT",
    category: "document",
    title: "Convert DOCX to TXT Online Free",
    metaDescription:
      "Take the plain text out of a Word DOCX, with no fonts, images or formatting. No Word needed, and nothing is uploaded.",
    h1: "Convert Word DOCX to TXT Online Free",
    subtitle: "Take the plain text out of a Word document.",
    accept: ACCEPT.docx,
    defaultTarget: "txt",
    recommendedFormats: ["txt", "pdf"],
    howTo: convertSteps("DOCX", "TXT", "You get the words only: no fonts, colours or images."),
    about:
      "Helpful when you want to paste text into a website, email or code editor without bringing Word's formatting along.",
    faqs: [
      {
        question: "What happens to tables and images?",
        answer: "Text inside tables is kept as plain lines. Images are left out.",
      },
      {
        question: "Will accents and other alphabets survive?",
        answer: "Yes. The file is saved as UTF-8, which covers all languages and emoji.",
      },
    ],
    relatedSlugs: ["docx-to-pdf", "text-to-pdf", "pptx-to-docx"],
  },
  {
    slug: "pptx-to-pdf",
    name: "PowerPoint to PDF",
    fromFormat: "PPTX",
    toFormat: "PDF",
    category: "document",
    title: "Convert PPTX to PDF Online Free",
    metaDescription:
      "Turn PowerPoint slides into a PDF, one slide per page. No PowerPoint needed, and nothing is uploaded.",
    h1: "Convert PPTX to PDF Online",
    subtitle: "Turn PowerPoint slides into a PDF, one slide per page.",
    accept: ACCEPT.slides,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf", "docx"],
    moreFormats: ["txt", "html"],
    howTo: convertSteps("PPTX", "PDF", "Each slide becomes one page with its colours, shapes and images."),
    about:
      "Share a deck with people who don't have PowerPoint, or print handouts. Charts, SmartArt and special effects may look simpler than in PowerPoint, so check the result.",
    faqs: [
      {
        question: "Are animations and videos kept?",
        answer: "No. A PDF is still, so each slide appears once with everything visible. Videos and sound are left out.",
      },
      {
        question: "Can I search the text in the PDF?",
        answer: "No. Slides are saved as images. Choose DOCX or TXT if you want the words.",
      },
    ],
    relatedSlugs: ["pptx-to-docx", "docx-to-pdf", "compress-pdf", "merge-pdf"],
  },
  {
    slug: "ppt-to-pdf",
    name: "PPT to PDF",
    fromFormat: "PPT",
    toFormat: "PDF",
    category: "document",
    title: "Convert PPT to PDF Online Free",
    metaDescription:
      "Save the text of an old .ppt PowerPoint file as a clean PDF. No PowerPoint needed, and nothing is uploaded.",
    h1: "Convert PPT to PDF Online",
    subtitle: "Open an old .ppt presentation and save it as a PDF.",
    accept: ACCEPT.slides,
    defaultTarget: "pdf",
    recommendedFormats: ["pdf", "docx"],
    moreFormats: ["txt", "html"],
    howTo: convertSteps("PPT", "PDF", "The slide text is placed on clean, simple pages."),
    about:
      "The .ppt format was used before PowerPoint 2007. This tool recovers the text from those files, but not their original design. For .pptx files, slides keep their look.",
    faqs: [
      {
        question: "Why does my PDF look plainer than the slides?",
        answer:
          "Only the text can be read from a .ppt file. To keep the design, open it in PowerPoint, Google Slides or LibreOffice, save it as .pptx and convert that.",
      },
      {
        question: "How do I know which type I have?",
        answer: "Look at the end of the file name. PowerPoint 2003 and earlier use .ppt, and newer versions use .pptx.",
      },
    ],
    relatedSlugs: ["pptx-to-pdf", "ppt-to-docx", "docx-to-pdf"],
  },
  {
    slug: "pptx-to-docx",
    name: "PowerPoint to Word",
    fromFormat: "PPTX",
    toFormat: "DOCX",
    category: "document",
    title: "Convert PPTX to DOCX Online Free",
    metaDescription:
      "Turn PowerPoint slides into a Word document you can edit. No Office needed, and nothing is uploaded.",
    h1: "Convert PPTX to DOCX Online",
    subtitle: "Turn your slides into a Word document you can edit.",
    accept: ACCEPT.slides,
    defaultTarget: "docx",
    recommendedFormats: ["docx", "pdf"],
    moreFormats: ["txt", "html"],
    howTo: convertSteps("PPTX", "DOCX", "Slide titles become headings, and bullet points become lists."),
    about:
      "A quick start for study notes, a script or a written report based on a presentation. It carries over the content, not the slide design.",
    faqs: [
      {
        question: "Will the document look like my slides?",
        answer: "No. It's laid out as a normal document so it's easy to edit. Choose PDF if you want pages that look like slides.",
      },
      {
        question: "Can I open it in Google Docs?",
        answer: "Yes. DOCX files open in Word, Google Docs, Apple Pages and LibreOffice.",
      },
    ],
    relatedSlugs: ["pptx-to-pdf", "ppt-to-docx", "docx-to-pdf"],
  },
  {
    slug: "ppt-to-docx",
    name: "PPT to Word",
    fromFormat: "PPT",
    toFormat: "DOCX",
    category: "document",
    title: "Convert PPT to DOCX Online Free",
    metaDescription:
      "Recover the text from an old .ppt PowerPoint file as a Word document you can edit. Nothing is uploaded.",
    h1: "Convert PPT to DOCX Online",
    subtitle: "Recover the text from an old .ppt file as an editable Word document.",
    accept: ACCEPT.slides,
    defaultTarget: "docx",
    recommendedFormats: ["docx", "pdf"],
    moreFormats: ["txt", "html"],
    howTo: convertSteps("PPT", "DOCX", "You get the text from each slide, ready to edit."),
    about:
      "For reusing notes from presentations made before PowerPoint 2007, when you no longer have a program that opens them.",
    faqs: [
      {
        question: "Are pictures from the slides included?",
        answer: "Not from .ppt files, only text. Save the file as .pptx in PowerPoint or LibreOffice first and images can be included.",
      },
      {
        question: "Some text is missing. Why?",
        answer: "Words inside charts, WordArt or pictures aren't stored as normal text in .ppt files, so they can't be read.",
      },
    ],
    relatedSlugs: ["ppt-to-pdf", "pptx-to-docx", "docx-to-pdf"],
  },
  {
    slug: "text-to-pdf",
    name: "Text to PDF",
    fromFormat: "TXT",
    toFormat: "PDF",
    category: "document",
    title: "Convert Text to PDF Online Free",
    metaDescription:
      "Paste text or add a TXT file and save it as a clean A4 PDF. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert Text to PDF Online",
    subtitle: "Paste text, or add a text file, and save it as a PDF.",
    accept: ".txt,.md,text/plain,text/markdown",
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: [
      { name: "Paste or add your text", text: "Type or paste into the box, or drop in a .txt or .md file." },
      { name: "Add a title", text: "It appears at the top of the first page. You can leave it empty." },
      { name: "Create and download", text: "Press Create PDF, then save the file." },
    ],
    about:
      "For notes, letters, lists and drafts you want to print or send in a form that can't be changed by accident. Long text runs onto new A4 pages by itself.",
    faqs: [
      {
        question: "Does it format Markdown?",
        answer: "No. Markdown files are accepted, but symbols such as # and ** appear as you typed them.",
      },
      {
        question: "Can I select the text in the PDF?",
        answer: "No. Pages are saved as images, so every language and emoji shows correctly. Keep your original text if you'll need to copy it.",
      },
    ],
    relatedSlugs: ["docx-to-pdf", "html-to-pdf", "merge-pdf", "protect-pdf"],
  },
  {
    slug: "html-to-pdf",
    name: "HTML to PDF",
    fromFormat: "HTML",
    toFormat: "PDF",
    category: "document",
    title: "Convert HTML to PDF Online Free",
    metaDescription:
      "Turn a saved HTML file into a readable PDF with headings, lists and tables. Free, and nothing is uploaded.",
    h1: "Convert HTML to PDF Online Free",
    subtitle: "Turn a saved HTML file into a clean, readable PDF.",
    accept: ".html,.htm,text/html",
    defaultTarget: "pdf",
    recommendedFormats: ["pdf"],
    howTo: convertSteps("HTML", "PDF", "Headings, paragraphs, lists and tables are laid out on A4 pages."),
    about:
      "Best for articles, exported notes and simple reports. It keeps the content and structure rather than copying the web page's exact design.",
    faqs: [
      {
        question: "Can I paste a web address?",
        answer: "No. Save the page as an HTML file first. To keep a web page exactly as it looks, use Print, then Save as PDF in your browser.",
      },
      {
        question: "Why is my page's styling missing?",
        answer: "Stylesheets, scripts and complex layouts aren't used. The PDF is laid out for reading instead.",
      },
    ],
    relatedSlugs: ["text-to-pdf", "docx-to-pdf", "merge-pdf"],
  },

  // ── Images ────────────────────────────────────────────────────────────────
  {
    slug: "heic-to-jpg",
    name: "HEIC to JPG",
    fromFormat: "HEIC",
    toFormat: "JPG",
    category: "image",
    title: "Convert HEIC to JPG Online Free",
    metaDescription:
      "Turn iPhone HEIC photos into JPGs that open on Windows, Android and every website. Free, and your photos are never uploaded.",
    h1: "Convert HEIC to JPG Online",
    subtitle: "Turn iPhone photos into JPGs that open anywhere.",
    accept: ACCEPT.heic,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "png", "webp", "pdf"],
    moreFormats: ["bmp"],
    howTo: convertSteps("HEIC", "JPG", "Photos are saved at full size and the highest JPG quality."),
    about:
      "iPhones save photos as HEIC to use less space, but many websites and Windows PCs won't open them. JPG works everywhere. Expect the JPG to be larger than the original.",
    faqs: [
      {
        question: "How do I make my iPhone take JPGs instead?",
        answer: "Open Settings, tap Camera, then Formats, and choose Most Compatible. New photos will be saved as JPG.",
      },
      {
        question: "Are the date and location kept?",
        answer: "No. The new JPG doesn't include hidden photo details such as date, camera or location. That's safer for sharing, but keep the originals for your album.",
      },
      {
        question: "Does it work with Live Photos?",
        answer: "The still picture is converted. The short video part is a separate file and isn't included.",
      },
    ],
    relatedSlugs: ["heic-to-pdf", "heic-to-png", "jpg-to-pdf", "jpg-to-webp"],
  },
  {
    slug: "heic-to-png",
    name: "HEIC to PNG",
    fromFormat: "HEIC",
    toFormat: "PNG",
    category: "image",
    title: "Convert HEIC to PNG Online Free",
    metaDescription:
      "Turn iPhone HEIC photos into PNGs for editing, with no extra compression. Free, and your photos are never uploaded.",
    h1: "Convert HEIC to PNG Online",
    subtitle: "Turn iPhone photos into PNGs that are ready for editing.",
    accept: ACCEPT.heic,
    defaultTarget: "png",
    recommendedFormats: ["png", "jpg", "webp", "pdf"],
    howTo: convertSteps("HEIC", "PNG", "PNG adds no compression of its own, so you can edit and save it repeatedly."),
    about:
      "Pick PNG when you plan to retouch a photo several times. For sharing or uploading, JPG looks the same and is far smaller.",
    faqs: [
      {
        question: "Why is the PNG so much bigger?",
        answer: "PNG keeps every pixel exactly. A 2 MB iPhone photo can easily become a 20 MB PNG.",
      },
      {
        question: "Does PNG improve the photo?",
        answer: "No. It keeps the quality you already have and avoids losing more when you save again.",
      },
    ],
    relatedSlugs: ["heic-to-jpg", "heic-to-webp", "png-to-jpg", "heic-to-pdf"],
  },
  {
    slug: "heic-to-webp",
    name: "HEIC to WebP",
    fromFormat: "HEIC",
    toFormat: "WebP",
    category: "image",
    title: "Convert HEIC to WebP Online Free",
    metaDescription:
      "Turn iPhone HEIC photos into WebP images for your website or shop. Free, and your photos are never uploaded.",
    h1: "Convert HEIC to WebP Online Free",
    subtitle: "Turn iPhone photos into WebP images for the web.",
    accept: ACCEPT.heic,
    defaultTarget: "webp",
    recommendedFormats: ["webp", "jpg", "png"],
    howTo: convertSteps("HEIC", "WebP", "WebP opens in every current browser and is usually smaller than JPG."),
    about:
      "For adding iPhone photos to a website, blog or online shop. If you need smaller files, open the WebP in Compress Images and lower the quality.",
    faqs: [
      {
        question: "Can I use WebP in email?",
        answer: "It's risky, because some email apps don't show it. Use JPG for email.",
      },
      {
        question: "Do browsers show HEIC directly?",
        answer: "Safari does, but most others don't. That's why photos for the web need converting.",
      },
    ],
    relatedSlugs: ["heic-to-jpg", "jpg-to-webp", "png-to-webp", "heic-to-png"],
  },
  {
    slug: "webp-to-png",
    name: "WebP to PNG",
    fromFormat: "WebP",
    toFormat: "PNG",
    category: "image",
    title: "Convert WebP to PNG Online Free",
    metaDescription:
      "Turn WebP images into PNGs you can open and edit in any program. Transparent backgrounds are kept. Nothing is uploaded.",
    h1: "Convert WebP to PNG Online",
    subtitle: "Turn WebP images into PNGs, with transparent backgrounds kept.",
    accept: ACCEPT.webp,
    defaultTarget: "png",
    recommendedFormats: ["png", "jpg", "pdf", "webp"],
    moreFormats: ["bmp"],
    howTo: convertSteps("WebP", "PNG", "Choose PNG for logos and graphics, or JPG for photos."),
    about:
      "Images saved from websites are often WebP, which older editors and office programs can't open. PNG works in all of them and keeps see-through areas.",
    faqs: [
      {
        question: "Why is the PNG larger than the WebP?",
        answer: "WebP is better at saving space. PNG stores every pixel exactly, which takes more room.",
      },
      {
        question: "Can I convert an animated WebP?",
        answer: "You'll get the first frame only, because PNG images don't move.",
      },
    ],
    relatedSlugs: ["webp-to-jpg", "png-to-webp", "png-to-jpg", "webp-to-pdf"],
  },
  {
    slug: "webp-to-jpg",
    name: "WebP to JPG",
    fromFormat: "WebP",
    toFormat: "JPG",
    category: "image",
    title: "Convert WebP to JPG Online Free",
    metaDescription:
      "Turn WebP images into JPGs that open in every app, form and photo printer. Free, and nothing is uploaded.",
    h1: "Convert WebP to JPG Online",
    subtitle: "Turn WebP images into JPGs that open anywhere.",
    accept: ACCEPT.webp,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "png", "pdf", "webp"],
    moreFormats: ["bmp"],
    howTo: convertSteps("WebP", "JPG", "Images are saved at full size and the highest JPG quality."),
    about:
      "The simplest fix when a website, form or print shop rejects your WebP picture. For logos or anything with a see-through background, use PNG instead.",
    faqs: [
      {
        question: "What happens to a transparent background?",
        answer: "It turns white, because JPG can't store transparency. Use WebP to PNG to keep it.",
      },
      {
        question: "Why do websites use WebP at all?",
        answer: "The files are smaller, so pages load faster. The trade-off is that some programs still can't open them.",
      },
    ],
    relatedSlugs: ["webp-to-png", "jpg-to-webp", "jpg-to-pdf", "png-to-jpg"],
  },
  {
    slug: "png-to-jpg",
    name: "PNG to JPG",
    fromFormat: "PNG",
    toFormat: "JPG",
    category: "image",
    title: "Convert PNG to JPG Online Free",
    metaDescription:
      "Turn PNG pictures into JPGs that are easier to share and upload. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert PNG to JPG Online",
    subtitle: "Turn PNG pictures into JPGs that are easier to share.",
    accept: ACCEPT.png,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "webp", "pdf", "png"],
    moreFormats: ["bmp"],
    howTo: convertSteps("PNG", "JPG", "Transparent areas become white, because JPG can't store them."),
    about:
      "Photos saved as PNG are often several times larger than they need to be. JPG suits photos. Keep PNG for logos, screenshots and text, where JPG can blur the edges.",
    faqs: [
      {
        question: "Will my picture lose quality?",
        answer: "A little, though you're unlikely to see it. This page uses the highest JPG quality.",
      },
      {
        question: "I need it even smaller. What should I do?",
        answer: "Open the JPG in Compress Images and move the quality slider down.",
      },
    ],
    relatedSlugs: ["jpg-to-png", "png-to-webp", "png-to-pdf", "webp-to-jpg"],
  },
  {
    slug: "png-to-webp",
    name: "PNG to WebP",
    fromFormat: "PNG",
    toFormat: "WebP",
    category: "image",
    title: "Convert PNG to WebP Online Free",
    metaDescription:
      "Turn PNG images into WebP files for faster web pages. Transparent backgrounds are kept. Free, and nothing is uploaded.",
    h1: "Convert PNG to WebP Online",
    subtitle: "Turn PNG images into WebP files for faster web pages.",
    accept: ACCEPT.png,
    defaultTarget: "webp",
    recommendedFormats: ["webp", "jpg", "pdf", "png"],
    moreFormats: ["bmp"],
    howTo: convertSteps("PNG", "WebP", "Transparent backgrounds are kept."),
    about:
      "A simple way to speed up a website or online shop. WebP works in every current browser. Savings vary: photos shrink the most, simple icons the least.",
    faqs: [
      {
        question: "Does WebP keep transparency?",
        answer: "Yes, just like PNG. That makes it a good replacement for logos and product cut-outs.",
      },
      {
        question: "Should I keep the original PNG?",
        answer: "Yes. Use the PNG for future editing, and the WebP on your site.",
      },
    ],
    relatedSlugs: ["jpg-to-webp", "webp-to-png", "png-to-jpg", "heic-to-webp"],
  },
  {
    slug: "jpg-to-webp",
    name: "JPG to WebP",
    fromFormat: "JPG",
    toFormat: "WebP",
    category: "image",
    title: "Convert JPG to WebP Online Free",
    metaDescription:
      "Turn JPG photos into WebP images for your website. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert JPG to WebP Online",
    subtitle: "Turn JPG photos into WebP images for your website.",
    accept: ACCEPT.jpg,
    defaultTarget: "webp",
    recommendedFormats: ["webp", "png", "pdf", "jpg"],
    moreFormats: ["bmp"],
    howTo: convertSteps("JPG", "WebP", "Photos are saved at the highest WebP quality."),
    about:
      "Use it when a website builder or speed test asks for modern image formats. If size matters most, use Compress Images, where you can set the quality yourself.",
    faqs: [
      {
        question: "Why is my WebP not smaller?",
        answer:
          "This page keeps quality as high as possible, and a JPG that was already compressed may not shrink. Lower the quality in Compress Images to save more.",
      },
      {
        question: "Does WebP work in every browser?",
        answer: "In every current one: Chrome, Edge, Firefox and Safari 14 or newer.",
      },
    ],
    relatedSlugs: ["png-to-webp", "webp-to-jpg", "jpg-to-png", "heic-to-webp"],
  },
  {
    slug: "jpg-to-png",
    name: "JPG to PNG",
    fromFormat: "JPG",
    toFormat: "PNG",
    category: "image",
    title: "Convert JPG to PNG Online Free",
    metaDescription:
      "Turn JPG photos into PNGs you can edit and save again without losing more quality. Free, and nothing is uploaded.",
    h1: "Convert JPG to PNG Online Free",
    subtitle: "Turn JPG photos into PNGs you can edit without losing more quality.",
    accept: ACCEPT.jpg,
    defaultTarget: "png",
    recommendedFormats: ["png", "webp", "pdf"],
    moreFormats: ["bmp", "gif"],
    howTo: convertSteps("JPG", "PNG", "The PNG will be larger, because nothing is thrown away."),
    about:
      "A JPG loses a little quality every time you save it. Switch to PNG before editing a picture several times, or when an app only accepts PNG.",
    faqs: [
      {
        question: "Will this make the background transparent?",
        answer: "No. PNG can store transparency, but converting doesn't remove a background.",
      },
      {
        question: "Does it fix a blurry JPG?",
        answer: "No. It keeps the picture as it is. Try the AI Photo Enhancer to sharpen it.",
      },
    ],
    relatedSlugs: ["png-to-jpg", "jpg-to-webp", "jpg-to-pdf", "webp-to-png"],
  },
  {
    slug: "avif-to-png",
    name: "AVIF to PNG",
    fromFormat: "AVIF",
    toFormat: "PNG",
    category: "image",
    title: "Convert AVIF to PNG Online Free",
    metaDescription:
      "Turn AVIF images into PNGs that open in any editor. Transparent backgrounds are kept. Free, and nothing is uploaded.",
    h1: "Convert AVIF to PNG Online",
    subtitle: "Turn AVIF images into PNGs that open in any editor.",
    accept: ACCEPT.avif,
    defaultTarget: "png",
    recommendedFormats: ["png", "jpg", "webp", "pdf"],
    moreFormats: ["bmp"],
    howTo: convertSteps("AVIF", "PNG", "Transparent backgrounds are kept."),
    about:
      "AVIF is a newer web format that many photo editors and office apps still can't open. PNG is the safe choice for editing, especially for graphics with see-through areas.",
    faqs: [
      {
        question: "It says my browser can't open the file. Why?",
        answer: "Your browser has to support AVIF. Update it, or use a current version of Chrome, Edge, Firefox or Safari.",
      },
      {
        question: "Are HDR colours kept?",
        answer: "No. Colours are converted to the standard range, so very bright HDR images may look a little flatter.",
      },
    ],
    relatedSlugs: ["avif-to-jpg", "webp-to-png", "png-to-jpg", "png-to-webp"],
  },
  {
    slug: "avif-to-jpg",
    name: "AVIF to JPG",
    fromFormat: "AVIF",
    toFormat: "JPG",
    category: "image",
    title: "Convert AVIF to JPG Online Free",
    metaDescription:
      "Turn AVIF images into JPGs that open on any phone, computer or website. Free, and nothing is uploaded.",
    h1: "Convert AVIF to JPG Online",
    subtitle: "Turn AVIF images into JPGs that open anywhere.",
    accept: ACCEPT.avif,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "png", "webp", "pdf"],
    moreFormats: ["bmp"],
    howTo: convertSteps("AVIF", "JPG", "Images are saved at full size and the highest JPG quality."),
    about:
      "For pictures saved from a website that won't open on your computer or upload to a form. The JPG will usually be larger, because AVIF packs images very tightly.",
    faqs: [
      {
        question: "What is an AVIF file?",
        answer: "A newer image format made for the web. It gives small files with good quality, but not every program supports it yet.",
      },
      {
        question: "JPG or PNG: which should I pick?",
        answer: "JPG for photos and sharing. PNG for logos, text and images with a transparent background.",
      },
    ],
    relatedSlugs: ["avif-to-png", "webp-to-jpg", "heic-to-jpg", "jpg-to-pdf"],
  },
  {
    slug: "svg-to-png",
    name: "SVG to PNG",
    fromFormat: "SVG",
    toFormat: "PNG",
    category: "image",
    title: "Convert SVG to PNG Online Free",
    metaDescription:
      "Turn SVG logos and icons into PNGs with a transparent background. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert SVG to PNG Online",
    subtitle: "Turn SVG logos and icons into PNGs with a transparent background.",
    accept: ACCEPT.svg,
    defaultTarget: "png",
    recommendedFormats: ["png", "jpg", "webp", "pdf"],
    moreFormats: ["bmp"],
    howTo: convertSteps("SVG", "PNG", "Small icons are enlarged to 1024 pixels so they stay sharp."),
    about:
      "Many apps, social networks and slide tools accept PNG but not SVG. Convert at the size you need, since a PNG gets blurry if you enlarge it later.",
    faqs: [
      {
        question: "How do I get an exact size?",
        answer: "Use Resize Image, which lets you type a width and height for the finished picture.",
      },
      {
        question: "Why do my fonts look different?",
        answer: "An SVG uses fonts installed on your device. Turn text into outlines in your design app before you export it.",
      },
    ],
    relatedSlugs: ["svg-to-jpg", "svg-to-pdf", "png-to-webp", "png-to-jpg"],
  },
  {
    slug: "svg-to-jpg",
    name: "SVG to JPG",
    fromFormat: "SVG",
    toFormat: "JPG",
    category: "image",
    title: "Convert SVG to JPG Online Free",
    metaDescription:
      "Turn SVG graphics into JPG pictures on a white background. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert SVG to JPG Online Free",
    subtitle: "Turn SVG graphics into JPG pictures on a white background.",
    accept: ACCEPT.svg,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "png", "webp", "pdf"],
    howTo: convertSteps("SVG", "JPG", "Transparent areas become white."),
    about:
      "Choose JPG when a form or marketplace asks for it. For most logos PNG is the better pick, because it keeps clean edges and a transparent background.",
    faqs: [
      {
        question: "Can I keep the background transparent?",
        answer: "Not in a JPG. Use SVG to PNG instead.",
      },
      {
        question: "My logo is white and has disappeared. What happened?",
        answer: "It's on a white background now. Save it as PNG, or add a coloured background to the SVG first.",
      },
    ],
    relatedSlugs: ["svg-to-png", "svg-to-pdf", "png-to-jpg", "jpg-to-pdf"],
  },
  {
    slug: "bmp-to-png",
    name: "BMP to PNG",
    fromFormat: "BMP",
    toFormat: "PNG",
    category: "image",
    title: "Convert BMP to PNG Online Free",
    metaDescription:
      "Turn large BMP images into PNGs that look identical and usually take far less space. Free, and nothing is uploaded.",
    h1: "Convert BMP to PNG Online Free",
    subtitle: "Turn large BMP images into smaller PNGs that look identical.",
    accept: ACCEPT.bmp,
    defaultTarget: "png",
    recommendedFormats: ["png", "jpg", "webp", "pdf"],
    howTo: convertSteps("BMP", "PNG", "Every pixel is kept, usually in a much smaller file."),
    about:
      "BMP files come from older Windows programs, scanners and lab equipment. They're usually not compressed, so they take up a lot of space. PNG stores the same picture more efficiently.",
    faqs: [
      {
        question: "Is anything lost?",
        answer: "No. PNG keeps every pixel, so the picture looks the same.",
      },
      {
        question: "How much smaller will it be?",
        answer: "It depends on the picture. Screenshots and drawings shrink a lot, detailed photos less.",
      },
    ],
    relatedSlugs: ["bmp-to-jpg", "png-to-webp", "png-to-jpg", "png-to-pdf"],
  },
  {
    slug: "bmp-to-jpg",
    name: "BMP to JPG",
    fromFormat: "BMP",
    toFormat: "JPG",
    category: "image",
    title: "Convert BMP to JPG Online Free",
    metaDescription:
      "Turn heavy BMP pictures into JPGs you can email and upload. Free, no sign-up, and nothing is uploaded.",
    h1: "Convert BMP to JPG Online Free",
    subtitle: "Turn heavy BMP pictures into JPGs you can email.",
    accept: ACCEPT.bmp,
    defaultTarget: "jpg",
    recommendedFormats: ["jpg", "png", "webp", "pdf"],
    howTo: convertSteps("BMP", "JPG", "JPG suits photos and scans. Pick PNG for drawings or text."),
    about:
      "A BMP photo can be too large to email. As a JPG it's usually a fraction of the size and opens on any phone or computer.",
    faqs: [
      {
        question: "Will I notice a difference?",
        answer: "Hardly. The highest JPG quality is used, though very sharp lines and text can look slightly softer.",
      },
      {
        question: "What still creates BMP files?",
        answer: "Mostly older versions of Paint, some scanners, and medical or industrial software.",
      },
    ],
    relatedSlugs: ["bmp-to-png", "jpg-to-webp", "jpg-to-pdf", "png-to-jpg"],
  },

  // ── Video ─────────────────────────────────────────────────────────────────
  {
    slug: "video-to-gif",
    name: "Video to GIF",
    fromFormat: "Video",
    toFormat: "GIF",
    category: "video",
    title: "Convert Video to GIF Online Free",
    metaDescription:
      "Turn a short MP4, MOV or WebM clip into a looping GIF. Choose the size and length. Free, and nothing is uploaded.",
    h1: "Convert Video to GIF Online",
    subtitle: "Turn a short video clip into a looping GIF.",
    accept: "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm",
    defaultTarget: "gif",
    recommendedFormats: ["gif"],
    howTo: [
      { name: "Add your video", text: "Drop an MP4, MOV or WebM in the box above, or choose it from your device." },
      { name: "Choose size and length", text: "Smaller and shorter GIFs load faster and are easier to send." },
      { name: "Create and download", text: "Press Create GIF, then save the file." },
    ],
    about:
      "For reactions, short demos and tutorials that should play by themselves. The GIF starts at the beginning of your clip, so trim the video first if you want a later part.",
    faqs: [
      {
        question: "Why is my GIF so large?",
        answer: "GIF is an old format that stores video poorly. Choose a smaller size and a shorter length, or share an MP4 instead.",
      },
      {
        question: "Does the GIF have sound?",
        answer: "No. GIFs can't store sound.",
      },
      {
        question: "Why do the colours look different?",
        answer: "A GIF can only show 256 colours at a time, so smooth areas such as skies may show bands.",
      },
    ],
    relatedSlugs: ["gif-to-mp4", "mov-to-mp4", "mp4-to-webm", "mp4-to-mp3"],
  },
  {
    slug: "gif-to-mp4",
    name: "GIF to MP4",
    fromFormat: "GIF",
    toFormat: "MP4",
    category: "video",
    title: "Convert GIF to MP4 Online Free",
    metaDescription:
      "Turn an animated GIF into an MP4 video that's usually smaller and easier to post. Free, and nothing is uploaded.",
    h1: "Convert GIF to MP4 Online",
    subtitle: "Turn an animated GIF into an MP4 video.",
    accept: ACCEPT.gif,
    defaultTarget: "mp4",
    recommendedFormats: ["mp4", "webm"],
    howTo: convertSteps("GIF", "MP4", "MP4 plays on phones, computers and social networks."),
    about:
      "Large GIFs are slow to load, and some social networks reject them. The same animation as an MP4 is usually much smaller.",
    faqs: [
      {
        question: "Will the video repeat like the GIF?",
        answer: "It plays once by default. Whether it loops depends on the app or website where you post it.",
      },
      {
        question: "Does the video have sound?",
        answer: "No. GIFs have no sound, so the video is silent.",
      },
    ],
    relatedSlugs: ["video-to-gif", "webm-to-mp4", "mp4-to-webm", "mov-to-mp4"],
  },
  {
    slug: "mp4-to-webm",
    name: "MP4 to WebM",
    fromFormat: "MP4",
    toFormat: "WebM",
    category: "video",
    title: "Convert MP4 to WebM Online Free",
    metaDescription:
      "Turn an MP4 video into WebM for websites and open-source tools. Free, no sign-up, and your video is never uploaded.",
    h1: "Convert MP4 to WebM Online",
    subtitle: "Turn an MP4 video into WebM for the web.",
    accept: "video/mp4,.mp4",
    defaultTarget: "webm",
    recommendedFormats: ["webm", "mp3", "gif"],
    moreFormats: ["wav"],
    howTo: convertSteps("MP4", "WebM", "Video takes time. Keep this tab open until it finishes."),
    about:
      "Some websites, wikis and open-source apps ask for WebM. If you just want a video that plays everywhere, keep the MP4.",
    faqs: [
      {
        question: "How long does it take?",
        answer: "Often longer than the video itself, depending on your device. Short clips on a computer work best.",
      },
      {
        question: "Will the WebM be smaller?",
        answer: "Not always. This page favours quality over size, so a well-compressed MP4 may come out larger.",
      },
    ],
    relatedSlugs: ["webm-to-mp4", "mov-to-mp4", "video-to-gif", "mp4-to-mp3"],
  },
  {
    slug: "webm-to-mp4",
    name: "WebM to MP4",
    fromFormat: "WebM",
    toFormat: "MP4",
    category: "video",
    title: "Convert WebM to MP4 Online Free",
    metaDescription:
      "Turn WebM screen recordings into MP4 videos that play on phones, TVs and in editors. Free, and nothing is uploaded.",
    h1: "Convert WebM to MP4 Online Free",
    subtitle: "Turn WebM recordings into MP4 videos that play anywhere.",
    accept: "video/webm,.webm",
    defaultTarget: "mp4",
    recommendedFormats: ["mp4", "gif", "mp3"],
    moreFormats: ["mov", "wav"],
    howTo: convertSteps("WebM", "MP4", "Video takes time. Keep this tab open until it finishes."),
    about:
      "Browser screen recorders usually save WebM, which iPhones, TVs and many video editors won't play. MP4 works in nearly all of them.",
    faqs: [
      {
        question: "My recording has no length or won't skip. Will this fix it?",
        answer: "Usually, yes. Browser recordings often leave out the length, and converting to MP4 writes it again.",
      },
      {
        question: "Can I convert a one-hour meeting?",
        answer: "It may take several hours or run out of memory in a browser. A desktop app such as HandBrake is better for long recordings.",
      },
    ],
    relatedSlugs: ["mp4-to-webm", "mov-to-mp4", "mkv-to-mp4", "video-to-gif"],
  },
  {
    slug: "mov-to-mp4",
    name: "MOV to MP4",
    fromFormat: "MOV",
    toFormat: "MP4",
    category: "video",
    title: "Convert MOV to MP4 Online Free",
    metaDescription:
      "Turn iPhone and Mac MOV videos into MP4s that play on Windows, Android and the web. Free, and nothing is uploaded.",
    h1: "Convert MOV to MP4 Online",
    subtitle: "Turn iPhone and Mac videos into MP4s that play anywhere.",
    accept: "video/quicktime,.mov",
    defaultTarget: "mp4",
    recommendedFormats: ["mp4", "webm", "mp3"],
    moreFormats: ["gif"],
    howTo: convertSteps("MOV", "MP4", "Video takes time. Keep this tab open until it finishes."),
    about:
      "iPhones and Macs record in MOV, which some Windows programs and websites won't accept. MP4 plays almost everywhere, including TVs and older phones.",
    faqs: [
      {
        question: "Does it work with 4K iPhone video?",
        answer: "Short clips can work on a computer, but 4K is slow and needs a lot of memory. If it fails, trim the clip or record in 1080p.",
      },
      {
        question: "Will the quality drop?",
        answer: "Slightly, because the video is saved again. The setting used is close to the original, and most people won't see a difference.",
      },
    ],
    relatedSlugs: ["mp4-to-mp3", "video-to-gif", "webm-to-mp4", "mp4-to-webm"],
  },
  {
    slug: "mkv-to-mp4",
    name: "MKV to MP4",
    fromFormat: "MKV",
    toFormat: "MP4",
    category: "video",
    title: "Convert MKV to MP4 Online Free",
    metaDescription:
      "Turn MKV videos into MP4s that play on phones, TVs and in browsers. Free, no sign-up, and your video is never uploaded.",
    h1: "Convert MKV to MP4 Online Free",
    subtitle: "Turn MKV videos into MP4s for phones, TVs and browsers.",
    accept: "video/x-matroska,.mkv",
    defaultTarget: "mp4",
    recommendedFormats: ["mp4", "webm", "mp3", "gif"],
    howTo: convertSteps("MKV", "MP4", "Video takes time. Keep this tab open until it finishes."),
    about:
      "MKV is popular for screen recordings from OBS and for saved films, but phones and browsers often won't play it. Best for short clips, since long films are too large for a browser.",
    faqs: [
      {
        question: "Are subtitles kept?",
        answer: "No. Only the picture and one sound track are included.",
      },
      {
        question: "I recorded with OBS. Is there a faster way?",
        answer: "Yes. In OBS, choose File, then Remux Recordings. It makes an MP4 in seconds without saving the video again.",
      },
    ],
    relatedSlugs: ["avi-to-mp4", "webm-to-mp4", "mov-to-mp4", "mp4-to-mp3"],
  },
  {
    slug: "avi-to-mp4",
    name: "AVI to MP4",
    fromFormat: "AVI",
    toFormat: "MP4",
    category: "video",
    title: "Convert AVI to MP4 Online Free",
    metaDescription:
      "Turn old AVI videos into MP4s that play on today's phones and TVs. Free, no sign-up, and your video is never uploaded.",
    h1: "Convert AVI to MP4 Online Free",
    subtitle: "Turn old AVI videos into MP4s that play on today's devices.",
    accept: "video/x-msvideo,.avi",
    defaultTarget: "mp4",
    recommendedFormats: ["mp4", "webm", "mp3", "gif"],
    howTo: convertSteps("AVI", "MP4", "Video takes time. Keep this tab open until it finishes."),
    about:
      "For home videos from older digital cameras and camcorders. Phones and TVs made today often can't play AVI, and an MP4 usually takes much less space.",
    faqs: [
      {
        question: "Will it look better than the original?",
        answer: "No. Converting can't add detail that wasn't recorded. It just makes the video playable.",
      },
      {
        question: "It stopped with an error. Why?",
        answer: "Some AVI files use rare video types, or are too large for browser memory. Try a shorter clip or a desktop app such as HandBrake.",
      },
    ],
    relatedSlugs: ["mkv-to-mp4", "mov-to-mp4", "webm-to-mp4", "mp4-to-mp3"],
  },

  // ── Audio ─────────────────────────────────────────────────────────────────
  {
    slug: "mp4-to-mp3",
    name: "MP4 to MP3",
    fromFormat: "MP4",
    toFormat: "MP3",
    category: "audio",
    title: "Convert MP4 to MP3 Online Free",
    metaDescription:
      "Save the sound from an MP4 video as an MP3. Free, no sign-up, and your video is never uploaded.",
    h1: "Convert MP4 to MP3 Online",
    subtitle: "Save the sound from a video as an MP3.",
    accept: "video/mp4,.mp4",
    defaultTarget: "mp3",
    recommendedFormats: ["mp3", "wav"],
    howTo: convertSteps("MP4", "MP3", "MP3 plays everywhere. Pick WAV if you want to edit the sound."),
    about:
      "Turn a recorded lecture, interview or meeting into something you can listen to on a walk. The MP3 is saved at 320 kbps, the highest MP3 quality.",
    faqs: [
      {
        question: "It says there's no sound to convert. Why?",
        answer: "Some videos, such as many screen recordings, have no sound track. Play the video first to check.",
      },
      {
        question: "Can I save only part of the video?",
        answer: "Not here. The whole sound track is saved. Trim the video on your phone or computer first.",
      },
    ],
    relatedSlugs: ["m4a-to-mp3", "wav-to-mp3", "video-to-gif", "mov-to-mp4"],
  },
  {
    slug: "wav-to-mp3",
    name: "WAV to MP3",
    fromFormat: "WAV",
    toFormat: "MP3",
    category: "audio",
    title: "Convert WAV to MP3 Online Free",
    metaDescription:
      "Turn large WAV recordings into MP3s that are easy to send and play anywhere. Free, and nothing is uploaded.",
    h1: "Convert WAV to MP3 Online",
    subtitle: "Turn large WAV recordings into MP3s that are easy to send.",
    accept: "audio/wav,audio/x-wav,.wav",
    defaultTarget: "mp3",
    recommendedFormats: ["mp3", "wav"],
    howTo: convertSteps("WAV", "MP3", "Saved at 320 kbps, the highest MP3 quality."),
    about:
      "WAV files aren't compressed, so a few minutes can be too big to email. A 320 kbps MP3 is about a quarter of the size of a CD-quality WAV and sounds the same to most people.",
    faqs: [
      {
        question: "Should I delete the WAV afterwards?",
        answer: "Keep it if you may edit the recording later. MP3 leaves out some detail that you can't get back.",
      },
      {
        question: "Can I make the MP3 even smaller?",
        answer: "Yes. The Audio Converter lets you choose a lower bitrate. 128 kbps is fine for speech.",
      },
    ],
    relatedSlugs: ["mp3-to-wav", "flac-to-mp3", "m4a-to-mp3", "mp4-to-mp3"],
  },
  {
    slug: "mp3-to-wav",
    name: "MP3 to WAV",
    fromFormat: "MP3",
    toFormat: "WAV",
    category: "audio",
    title: "Convert MP3 to WAV Online Free",
    metaDescription:
      "Turn MP3 files into 16-bit WAV for editing, samplers and older equipment. Free, and nothing is uploaded.",
    h1: "Convert MP3 to WAV Online",
    subtitle: "Turn MP3 files into WAV for editing and older equipment.",
    accept: "audio/mp3,audio/mpeg,.mp3",
    defaultTarget: "wav",
    recommendedFormats: ["wav", "mp3"],
    howTo: convertSteps("MP3", "WAV", "You get a standard 16-bit WAV."),
    about:
      "Some editors, samplers, phone systems and transcription tools only accept WAV. The file will be several times larger than the MP3.",
    faqs: [
      {
        question: "Does WAV sound better than my MP3?",
        answer: "No. What the MP3 left out can't be restored. The WAV sounds the same but is easier for some programs to use.",
      },
      {
        question: "Why is the file so big?",
        answer: "WAV isn't compressed. CD-quality stereo takes about 10 MB per minute.",
      },
    ],
    relatedSlugs: ["wav-to-mp3", "flac-to-mp3", "m4a-to-mp3", "ogg-to-mp3"],
  },
  {
    slug: "flac-to-mp3",
    name: "FLAC to MP3",
    fromFormat: "FLAC",
    toFormat: "MP3",
    category: "audio",
    title: "Convert FLAC to MP3 Online Free",
    metaDescription:
      "Turn FLAC music into 320 kbps MP3s for phones, cars and older players. Free, and nothing is uploaded.",
    h1: "Convert FLAC to MP3 Online Free",
    subtitle: "Turn FLAC music into MP3s for phones, cars and older players.",
    accept: "audio/flac,.flac",
    defaultTarget: "mp3",
    recommendedFormats: ["mp3", "wav", "aac"],
    moreFormats: ["ogg", "m4a"],
    howTo: convertSteps("FLAC", "MP3", "Saved at 320 kbps, the highest MP3 quality."),
    about:
      "FLAC keeps every detail but takes up space, and many car stereos can't play it. Keep your FLAC files as the master copy and use MP3 on the go.",
    faqs: [
      {
        question: "Will I hear a difference?",
        answer: "At 320 kbps, most people can't tell on normal headphones or in a car.",
      },
      {
        question: "Are the artist and title kept?",
        answer: "Basic details such as title and artist usually carry over. Album art doesn't.",
      },
    ],
    relatedSlugs: ["wav-to-mp3", "m4a-to-mp3", "ogg-to-mp3", "mp3-to-wav"],
  },
  {
    slug: "m4a-to-mp3",
    name: "M4A to MP3",
    fromFormat: "M4A",
    toFormat: "MP3",
    category: "audio",
    title: "Convert M4A to MP3 Online Free",
    metaDescription:
      "Turn iPhone Voice Memos and other M4A files into MP3s that play anywhere. Free, and nothing is uploaded.",
    h1: "Convert M4A to MP3 Online Free",
    subtitle: "Turn iPhone Voice Memos and other M4A files into MP3s.",
    accept: "audio/mp4,audio/x-m4a,.m4a",
    defaultTarget: "mp3",
    recommendedFormats: ["mp3", "wav", "aac"],
    moreFormats: ["ogg", "flac"],
    howTo: convertSteps("M4A", "MP3", "Saved at 320 kbps, the highest MP3 quality."),
    about:
      "Voice Memos on iPhone save as M4A, which some websites, transcription tools and older players refuse. MP3 is accepted almost everywhere.",
    faqs: [
      {
        question: "How do I get a Voice Memo off my iPhone?",
        answer: "Open the memo, tap the three dots, then Save to Files. You can then choose it here, or send it to your computer.",
      },
      {
        question: "Why won't my old iTunes song convert?",
        answer: "Songs bought before 2009, and Apple Music downloads, are copy-protected and can't be converted.",
      },
    ],
    relatedSlugs: ["aac-to-mp3", "wav-to-mp3", "mp4-to-mp3", "mp3-to-wav"],
  },
  {
    slug: "ogg-to-mp3",
    name: "OGG to MP3",
    fromFormat: "OGG",
    toFormat: "MP3",
    category: "audio",
    title: "Convert OGG to MP3 Online Free",
    metaDescription:
      "Turn OGG audio and saved WhatsApp voice messages into MP3s that play anywhere. Free, and nothing is uploaded.",
    h1: "Convert OGG to MP3 Online Free",
    subtitle: "Turn OGG audio and WhatsApp voice messages into MP3s.",
    accept: "audio/ogg,.ogg,.oga,.opus",
    defaultTarget: "mp3",
    recommendedFormats: ["mp3", "wav", "aac"],
    howTo: convertSteps("OGG", "MP3", "MP3 opens on iPhones, in cars and in almost every app."),
    about:
      "WhatsApp voice messages are saved in this format, and so are many game sounds. iPhones, car stereos and email apps often can't play them until they're converted.",
    faqs: [
      {
        question: "How do I save a WhatsApp voice message?",
        answer: "Press and hold the message, tap Forward or Share, and save it to your files. The name usually ends in .opus or .ogg.",
      },
      {
        question: "Can this turn speech into text?",
        answer: "No, it only changes the file type. The MP3 will work with most transcription tools.",
      },
    ],
    relatedSlugs: ["m4a-to-mp3", "aac-to-mp3", "wav-to-mp3", "mp3-to-wav"],
  },
  {
    slug: "aac-to-mp3",
    name: "AAC to MP3",
    fromFormat: "AAC",
    toFormat: "MP3",
    category: "audio",
    title: "Convert AAC to MP3 Online Free",
    metaDescription:
      "Turn AAC audio into MP3s that play on older players, in cars and in editors. Free, and nothing is uploaded.",
    h1: "Convert AAC to MP3 Online Free",
    subtitle: "Turn AAC audio into MP3s that play on any device.",
    accept: "audio/aac,.aac",
    defaultTarget: "mp3",
    recommendedFormats: ["mp3", "wav", "m4a"],
    howTo: convertSteps("AAC", "MP3", "Saved at 320 kbps, the highest MP3 quality."),
    about:
      "AAC sounds good at small sizes, but raw .aac files from recorders and radio streams don't open in every player. MP3 does.",
    faqs: [
      {
        question: "Is AAC the same as M4A?",
        answer: "Nearly. M4A is usually AAC sound inside a file that also holds the title and artist. Raw .aac files have the sound only.",
      },
      {
        question: "Does converting reduce quality?",
        answer: "Very slightly, because both formats leave out some detail. At 320 kbps you're unlikely to hear it.",
      },
    ],
    relatedSlugs: ["m4a-to-mp3", "ogg-to-mp3", "wav-to-mp3", "flac-to-mp3"],
  },

  // ── Data ──────────────────────────────────────────────────────────────────
  {
    slug: "json-to-csv",
    name: "JSON to CSV",
    fromFormat: "JSON",
    toFormat: "CSV",
    category: "data",
    title: "Convert JSON to CSV Online Free",
    metaDescription:
      "Turn JSON records into a CSV you can open in Excel or Google Sheets. Free, no sign-up, and your data is never uploaded.",
    h1: "Convert JSON to CSV Online",
    subtitle: "Turn JSON records into a table for Excel or Google Sheets.",
    accept: ".json,application/json,text/json",
    defaultTarget: "csv",
    recommendedFormats: ["csv", "xml"],
    howTo: convertSteps("JSON", "CSV", "Each record becomes a row, and each field a column."),
    about:
      "Works best with a list of similar records, such as an export from an app or API. If records have different fields, every field gets a column and the gaps stay empty.",
    faqs: [
      {
        question: "What happens to data inside data?",
        answer: "Nested values are kept as JSON text in a single cell. Flatten the JSON first if you want them in separate columns.",
      },
      {
        question: "Why does Excel show strange characters?",
        answer: "In Excel, open the file with Data, then From Text/CSV, and choose UTF-8. Google Sheets does this for you.",
      },
    ],
    relatedSlugs: ["csv-to-json", "json-to-xml", "xml-to-json"],
  },
  {
    slug: "csv-to-json",
    name: "CSV to JSON",
    fromFormat: "CSV",
    toFormat: "JSON",
    category: "data",
    title: "Convert CSV to JSON Online Free",
    metaDescription:
      "Turn spreadsheet rows into JSON records for apps and scripts. Free, no sign-up, and your data is never uploaded.",
    h1: "Convert CSV to JSON Online",
    subtitle: "Turn spreadsheet rows into JSON records.",
    accept: ".csv,text/csv",
    defaultTarget: "json",
    recommendedFormats: ["json", "xml"],
    howTo: convertSteps("CSV", "JSON", "The first row is used for the field names."),
    about:
      "For moving a spreadsheet into an app, script or website. Export the sheet as CSV, make sure the first row has column names, and convert.",
    faqs: [
      {
        question: "Are numbers kept as numbers?",
        answer: "Yes, except values with leading zeros, such as phone numbers and postcodes. Those stay as text so nothing is lost.",
      },
      {
        question: "Can cells contain commas or line breaks?",
        answer: "Yes, as long as the cell is in quotation marks. Excel and Google Sheets add them for you.",
      },
    ],
    relatedSlugs: ["json-to-csv", "xml-to-json", "json-to-xml"],
  },
  {
    slug: "json-to-xml",
    name: "JSON to XML",
    fromFormat: "JSON",
    toFormat: "XML",
    category: "data",
    title: "Convert JSON to XML Online Free",
    metaDescription:
      "Turn JSON into well-formed XML for older systems and feeds. Free, no sign-up, and your data is never uploaded.",
    h1: "Convert JSON to XML Online Free",
    subtitle: "Turn JSON into well-formed XML.",
    accept: ".json,application/json",
    defaultTarget: "xml",
    recommendedFormats: ["xml", "csv"],
    howTo: convertSteps("JSON", "XML", "Each key becomes an XML element."),
    about:
      "Some business systems, government portals and product feeds still expect XML. This gives you a tidy starting point that you can adjust to match their schema.",
    faqs: [
      {
        question: "What is the outer element called?",
        answer: "It's named root. Rename it in a text editor if your system expects something else.",
      },
      {
        question: "Can it match my XML schema?",
        answer: "No. It follows the structure of your JSON. Arrange the JSON to match the schema before you convert.",
      },
    ],
    relatedSlugs: ["xml-to-json", "json-to-csv", "csv-to-json"],
  },
  {
    slug: "xml-to-json",
    name: "XML to JSON",
    fromFormat: "XML",
    toFormat: "JSON",
    category: "data",
    title: "Convert XML to JSON Online Free",
    metaDescription:
      "Turn XML files and feeds into neatly indented JSON, attributes included. Free, and your data is never uploaded.",
    h1: "Convert XML to JSON Online Free",
    subtitle: "Turn XML files and feeds into neatly indented JSON.",
    accept: ".xml,application/xml,text/xml",
    defaultTarget: "json",
    recommendedFormats: ["json", "csv"],
    howTo: convertSteps("XML", "JSON", "Attributes are kept, grouped under @attributes."),
    about:
      "For reading an RSS feed, sitemap or export from an older system in code that expects JSON.",
    faqs: [
      {
        question: "Where do attributes go?",
        answer: "Into a field called @attributes on the same item, so nothing is lost.",
      },
      {
        question: "Why does it say my XML isn't valid?",
        answer: "XML is strict: one missing closing tag or an unescaped & stops it from being read. Fix the line it mentions and try again.",
      },
    ],
    relatedSlugs: ["json-to-xml", "json-to-csv", "csv-to-json"],
  },

  // ── ZIP ───────────────────────────────────────────────────────────────────
  {
    slug: "create-zip",
    name: "Create ZIP",
    fromFormat: "Files",
    toFormat: "ZIP",
    category: "data",
    title: "Create ZIP File Online Free",
    metaDescription:
      "Put several files into one ZIP that's easy to send. Free, no sign-up, and your files are never uploaded.",
    h1: "Create ZIP Online Free",
    subtitle: "Put several files into one ZIP that's easy to send.",
    accept: "*/*",
    defaultTarget: "zip",
    recommendedFormats: ["zip"],
    howTo: [
      { name: "Add your files", text: "Drop files of any type in the box above, or choose them from your device." },
      { name: "Check the list", text: "Remove anything you don't want, or add more." },
      { name: "Create and download", text: "Press Create ZIP, then save the file." },
    ],
    about:
      "Useful when an email or form only allows one attachment. Documents and text shrink in a ZIP. Photos, videos and PDFs are already compressed, so they stay about the same size.",
    faqs: [
      {
        question: "Can I add a whole folder?",
        answer: "Not directly. Open the folder, select everything inside, and drop the files here.",
      },
      {
        question: "Can I put a password on the ZIP?",
        answer: "No. For sensitive documents, protect the PDFs with a password first, then add them to the ZIP.",
      },
    ],
    relatedSlugs: ["extract-zip", "compress-pdf", "protect-pdf"],
  },
  {
    slug: "extract-zip",
    name: "Extract ZIP",
    fromFormat: "ZIP",
    toFormat: "Files",
    category: "data",
    title: "Extract ZIP Online Free – Unzip Files",
    metaDescription:
      "Open a ZIP and save the files inside, one by one. No software needed, and your ZIP is never uploaded.",
    h1: "Extract ZIP Online Free",
    subtitle: "Open a ZIP and save the files inside.",
    accept: ".zip,application/zip,application/x-zip-compressed",
    defaultTarget: "zip",
    recommendedFormats: ["zip"],
    howTo: [
      { name: "Add your ZIP", text: "Drop it in the box above, or choose it from your device." },
      { name: "Open it", text: "Press Extract files to see everything inside." },
      { name: "Save what you need", text: "Download only the files you want." },
    ],
    about:
      "Handy on phones, Chromebooks and work computers where you can't install software, or when you only need one file from a large ZIP.",
    faqs: [
      {
        question: "Does it open RAR or 7z files?",
        answer: "No, only ZIP. For those formats, use a free program such as 7-Zip on a computer.",
      },
      {
        question: "Can it open a ZIP with a password?",
        answer: "No. Password-protected ZIP files aren't supported.",
      },
    ],
    relatedSlugs: ["create-zip", "merge-pdf", "compress-pdf"],
  },
];

const BY_SLUG = new Map(PSEO_PAIRS.map((pair) => [pair.slug, pair]));

export function getAllPseoSlugs(): string[] {
  return PSEO_PAIRS.map((p) => p.slug);
}

export function getPseoPairBySlug(slug: string): PseoConversionPair | undefined {
  return BY_SLUG.get(slug.toLowerCase());
}

/** Only hand-picked links. A short, relevant list beats a padded one. */
export function getRelatedPseoPairs(slug: string): PseoConversionPair[] {
  return (getPseoPairBySlug(slug)?.relatedSlugs ?? [])
    .map((s) => getPseoPairBySlug(s))
    .filter((p): p is PseoConversionPair => p !== undefined);
}

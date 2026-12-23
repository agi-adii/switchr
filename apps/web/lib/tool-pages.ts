import type { Metadata } from "next";
import type { PseoConversionPair, PseoFaq, PseoHowToStep } from "@/lib/pseo-registry";
import { getAbsoluteUrl } from "@/lib/site-config";
import { TOOLS_CATALOG, type CatalogTool } from "@/lib/tools-catalog";

/**
 * Words for the tool pages. The /convert/<slug> pages come from pseo-registry.ts; the
 * pages that handle many formats are written here. Same writing rules as over there.
 */
export interface ToolPageContent {
  path: string;
  /** What people call the tool. Used in links, breadcrumbs and structured data. */
  name: string;
  h1: string;
  /** One plain sentence under the heading. */
  intro: string;
  metaTitle: string;
  metaDescription: string;
  howToTitle: string;
  steps: PseoHowToStep[];
  about: string;
  faqs: PseoFaq[];
}

const ADD: PseoHowToStep = {
  name: "Add your files",
  text: "Drop them in the box above, or choose them from your device.",
};
const SAVE: PseoHowToStep = {
  name: "Save the result",
  text: "Download files one by one, or all together in a ZIP.",
};

const FIRST_VIDEO_DOWNLOAD: PseoFaq = {
  question: "Why is the first file slow to start?",
  answer:
    "The first time, your browser downloads the converter itself, about 30 MB. It is kept for later visits. Your own file isn't sent anywhere.",
};

export const TOOL_PAGES = {
  images: {
    path: "/convert/images",
    name: "Image Converter",
    h1: "Image Converter",
    intro: "Change photos and graphics to JPG, PNG, WebP, PDF and more.",
    metaTitle: "Free Image Converter – HEIC, WebP, PNG, JPG",
    metaDescription:
      "Convert HEIC, WebP, AVIF, SVG, PNG and JPG images, or resize photos, many at once. Free, no sign-up, and nothing is uploaded.",
    howToTitle: "How to convert images",
    steps: [ADD, { name: "Choose a format", text: "JPG suits photos, PNG keeps transparency, and WebP makes small files for websites." }, SAVE],
    about:
      "You can mix types: add HEIC, PNG and WebP files together and save them all as JPG. JPG has no transparency, so see-through areas become white. Animated GIFs keep only their first frame.",
    faqs: [
      {
        question: "Which format should I choose?",
        answer:
          "JPG for photos you want to share, PNG for screenshots, logos and anything see-through, and WebP for websites. Choose PDF when someone asks for a document.",
      },
      {
        question: "Does converting reduce quality?",
        answer:
          "PNG and BMP keep every pixel. JPG and WebP leave out detail that is hard to see. Converting a JPG to PNG won't bring lost detail back.",
      },
    ],
  },
  video: {
    path: "/convert/video",
    name: "Video Converter",
    h1: "Video Converter",
    intro: "Change videos to MP4, WebM, MOV, MKV or GIF, or keep only the sound.",
    metaTitle: "Free Video Converter – MP4, WebM, MOV, MKV, GIF",
    metaDescription:
      "Convert MP4, MOV, WebM, MKV and AVI videos, make GIFs or save the sound as MP3. Free, no sign-up, and your video is never uploaded.",
    howToTitle: "How to convert a video",
    steps: [ADD, { name: "Choose a format", text: "MP4 plays almost everywhere. Pick MP3 or WAV to keep only the sound." }, SAVE],
    about:
      "Your own device does the work, so speed depends on it. A short clip takes seconds to minutes, and a long film may take longer than its running time or not fit in memory. For large videos, use a computer.",
    faqs: [
      FIRST_VIDEO_DOWNLOAD,
      {
        question: "How large can my video be?",
        answer:
          "There is no fixed limit, but the browser has to hold the whole video in memory. Up to about 200 MB usually works on a computer, and less on a phone.",
      },
    ],
  },
  audio: {
    path: "/convert/audio",
    name: "Audio Converter",
    h1: "Audio Converter",
    intro: "Change music and recordings to MP3, WAV, M4A, AAC, OGG or FLAC.",
    metaTitle: "Free Audio Converter – MP3, WAV, FLAC, AAC, OGG",
    metaDescription:
      "Convert WAV, FLAC, M4A, AAC, OGG and MP3 files and choose the sound quality. Free, no sign-up, and nothing is uploaded.",
    howToTitle: "How to convert audio",
    steps: [ADD, { name: "Choose a format", text: "MP3 plays on everything. WAV and FLAC keep the full sound but take more space." }, SAVE],
    about:
      "Use WAV or FLAC if you plan to edit the sound, and MP3 or M4A for listening and sharing. Turning an MP3 into WAV makes the file larger but not better, because the missing detail can't be restored.",
    faqs: [
      FIRST_VIDEO_DOWNLOAD,
      {
        question: "Which sound quality should I pick?",
        answer:
          "320 kbps for music you care about, 192 kbps for everyday listening, and 128 kbps for speech or when the file has to be small.",
      },
    ],
  },
  documents: {
    path: "/convert/documents",
    name: "Document Converter",
    h1: "Document Converter",
    intro: "Convert Word, PowerPoint, PDF, web page and text files.",
    metaTitle: "Free Document Converter – DOCX, PPTX, PDF, TXT",
    metaDescription:
      "Convert between Word, PowerPoint, PDF, HTML and plain text without Office. Free, no sign-up, and your documents are never uploaded.",
    howToTitle: "How to convert a document",
    steps: [ADD, { name: "Choose a format", text: "You see only the formats your files can be turned into." }, SAVE],
    about:
      "The text always comes across, but complex layouts may not look exactly the same. If a document has to look identical, export it from the app that made it. Scanned pages are pictures, so there is no text to convert.",
    faqs: [
      {
        question: "Can I turn a PDF into an editable Word file?",
        answer:
          "Yes, the text becomes editable. Columns, tables and exact spacing may need tidying, because a PDF stores positions on a page rather than paragraphs.",
      },
      {
        question: "Does it open old .doc files?",
        answer:
          "No. Open the file in Word, Google Docs or LibreOffice, save it as .docx, and convert that. Old .ppt slides do work, but only their text comes across.",
      },
    ],
  },
  data: {
    path: "/convert/data",
    name: "Data Converter",
    h1: "Data Converter",
    intro: "Convert JSON, CSV and XML, from a file or pasted text.",
    metaTitle: "Free JSON, CSV & XML Converter Online",
    metaDescription:
      "Convert JSON, CSV and XML to each other, or to TSV, SQL or an HTML table. Add a file or paste. Free, and nothing is uploaded.",
    howToTitle: "How to convert data",
    steps: [
      { name: "Add or paste your data", text: "Drop a JSON, CSV or XML file, or paste the text." },
      { name: "Choose a format", text: "CSV opens in Excel and Google Sheets. JSON and XML are for apps and developers." },
      { name: "Check and save", text: "Preview the result as a table, then download it." },
    ],
    about:
      "Best for lists where every record has the same fields, such as contacts, orders or products. Values nested inside a record don't fit neatly into a table, so check the preview before you use the CSV.",
    faqs: [
      {
        question: "Can I use it for an Excel file?",
        answer: "Yes, if you save the sheet as CSV first. In Excel, choose File, Save As, then CSV UTF-8.",
      },
      {
        question: "Why do I get an error with my JSON?",
        answer:
          "Usually a missing quote or bracket, or a comma after the last item. The message says where the problem was found.",
      },
    ],
  },
  compress: {
    path: "/compress",
    name: "Compress Images",
    h1: "Compress Images",
    intro: "Make photos and graphics smaller for email, forms and websites.",
    metaTitle: "Free Image Compressor – Shrink JPG, PNG & WebP",
    metaDescription:
      "Make JPG, PNG, WebP and HEIC images smaller and choose how much quality to keep. Free, no sign-up, and nothing is uploaded.",
    howToTitle: "How to compress images",
    steps: [ADD, { name: "Set the quality", text: "75% suits most photos. Go lower if a website has a strict size limit." }, SAVE],
    about:
      "Photos straight from a camera or phone shrink the most. An image that was already compressed may not get smaller, and then you get the original back.",
    faqs: [
      {
        question: "Will I see a difference?",
        answer:
          "Rarely at 75% or higher. Lower settings can blur small text and leave blocky edges, so use Preview before you download.",
      },
      {
        question: "Can I compress a PDF here?",
        answer: "Use the Compress PDF tool instead. It can shrink a PDF while keeping its text selectable.",
      },
    ],
  },
  pdfTools: {
    path: "/pdf-tools",
    name: "PDF Tools",
    h1: "Images to PDF and PDF to Images",
    intro: "Put pictures into one PDF, or save PDF pages as pictures.",
    metaTitle: "Free PDF Tools – Images to PDF, PDF to Images",
    metaDescription:
      "Combine photos into one PDF, or save PDF pages as JPG, PNG or WebP. Links to merge, split, compress and protect. Nothing is uploaded.",
    howToTitle: "How to convert images and PDFs",
    steps: [
      { name: "Pick a direction", text: "Choose Images to PDF or PDF to images at the top." },
      { name: "Add your files", text: "Drag pictures into the order you want, or choose which PDF pages to save." },
      { name: "Save the result", text: "You get one PDF, or a ZIP with a picture of each page." },
    ],
    about:
      "Use A4 for anything that will be printed, and Same as each image for a photo album without white borders. Turning pages into pictures is handy for slides and websites, but the text can no longer be selected.",
    faqs: [
      {
        question: "Can I mix different image types in one PDF?",
        answer: "Yes. JPG, PNG, WebP, HEIC, SVG, AVIF, BMP and GIF files can all go into the same PDF.",
      },
      {
        question: "How sharp are the page images?",
        answer:
          "Up to 144 DPI, which is clear on screens and for small prints. For professional printing, send the PDF itself.",
      },
    ],
  },
  crop: {
    path: "/tools/crop",
    name: "Crop & Rotate Image",
    h1: "Crop and Rotate Images",
    intro: "Cut, turn and mirror a photo, freely or to a set shape.",
    metaTitle: "Free Image Cropper – Crop, Rotate & Flip Photos",
    metaDescription:
      "Crop, rotate and flip JPG, PNG, WebP and HEIC photos. Square, 16:9, story and passport shapes. Free, and nothing is uploaded.",
    howToTitle: "How to crop a photo",
    steps: [
      { name: "Add a photo", text: "Drop it in the box above, or choose it from your device." },
      { name: "Frame it", text: "Pick a shape or drag the corners. Rotate or flip if you need to." },
      { name: "Crop and save", text: "Choose JPG, PNG or WebP, press Crop image, then download it." },
    ],
    about:
      "The result is cut from your original photo, not from the preview on screen, so it stays as sharp as the original. For a profile picture choose Square, and for a phone wallpaper or story choose Story.",
    faqs: [
      {
        question: "Can I crop to an exact size, such as 1080 × 1080?",
        answer:
          "Yes. Type the width and height under Exact size. The photo has to be at least that large. To make it smaller without cutting, use Resize Images.",
      },
      {
        question: "Is the passport shape accepted everywhere?",
        answer:
          "It has the 35 × 45 mm proportions many countries use, but not all. Rules about head size and background also differ, so check your country's requirements.",
      },
    ],
  },
  enhance: {
    path: "/tools/enhance",
    name: "AI Photo Enhancer",
    h1: "AI Photo Enhancer",
    intro: "Improve light, colour and sharpness, or make a small photo up to 4× larger.",
    metaTitle: "Free AI Photo Enhancer & Image Upscaler",
    metaDescription:
      "Brighten, sharpen and enlarge photos up to 4×, with a before and after view. Free, no sign-up, and your photo is never uploaded.",
    howToTitle: "How to enhance a photo",
    steps: [
      { name: "Add a photo", text: "Drop it in the box above, or choose it from your device." },
      { name: "Pick a look and size", text: "The preview shows the change. Choose 2× or 4× to make a small photo larger." },
      { name: "Compare and save", text: "Drag the line to see before and after, then download the photo." },
    ],
    about:
      "Best for small or slightly soft photos, such as old web images and cropped pictures. AI enlarging guesses the missing detail, so faces and small text can come out slightly different from reality. It can't repair a badly blurred photo.",
    faqs: [
      {
        question: "Why does enlarging take so long?",
        answer:
          "The AI runs on your own device, piece by piece. A small photo takes seconds on a fast computer and minutes on a phone. The first time, your browser also downloads the AI itself, about 30 MB.",
      },
      {
        question: "Why can't I enlarge my phone photo?",
        answer:
          "Photos over 4 megapixels are already large, and enlarging them would need more memory than a browser allows. You can still improve their light and colour.",
      },
    ],
  },
} satisfies Record<string, ToolPageContent>;

export function pageFromPair(pair: PseoConversionPair): ToolPageContent {
  const howTo: Record<string, string> = {
    "merge-pdf": "How to merge PDFs",
    "split-pdf": "How to split a PDF",
    "compress-pdf": "How to compress a PDF",
    "protect-pdf": "How to protect a PDF",
    "unlock-pdf": "How to unlock a PDF",
    "create-zip": "How to create a ZIP",
    "extract-zip": "How to open a ZIP",
    "video-to-gif": "How to turn a video into a GIF",
    "text-to-pdf": "How to turn text into a PDF",
  };
  return {
    path: `/convert/${pair.slug}`,
    name: pair.name,
    h1: pair.h1,
    intro: pair.subtitle,
    metaTitle: pair.title,
    metaDescription: pair.metaDescription,
    howToTitle: howTo[pair.slug] ?? `How to convert ${pair.name}`,
    steps: pair.howTo,
    about: pair.about,
    faqs: pair.faqs,
  };
}

export function toolMetadata(page: ToolPageContent): Metadata {
  return pageMetadata({
    path: page.path,
    title: page.metaTitle,
    description: page.metaDescription,
    image: { title: page.h1, subtitle: page.intro },
    keywords: [page.name, `${page.name} online`, `free ${page.name}`, `${page.name} without uploading`],
  });
}

/** Title, description, canonical address and share picture for any page. */
export function pageMetadata({
  path,
  title,
  description,
  image,
  keywords,
}: {
  path: string;
  title: string;
  description: string;
  image: { title: string; subtitle: string };
  keywords?: string[];
}): Metadata {
  const url = getAbsoluteUrl(path);
  const fullTitle = `${title} | Switchr`;
  const picture = `/api/og?${new URLSearchParams(image)}`;
  return {
    title: { absolute: fullTitle },
    description,
    keywords: keywords?.map((word) => word.toLowerCase()),
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: "Switchr",
      type: "website",
      images: [{ url: picture, width: 1200, height: 630, alt: `${image.title} - Switchr` }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [picture] },
  };
}

const BY_HREF = new Map(TOOLS_CATALOG.map((tool) => [tool.href, tool]));

export const toolsForSlugs = (slugs: string[]): CatalogTool[] =>
  slugs.flatMap((slug) => BY_HREF.get(`/convert/${slug}`) ?? []);

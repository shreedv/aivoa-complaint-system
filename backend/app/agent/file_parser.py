import io
from pypdf import PdfReader
from docx import Document


def extract_text_from_upload(filename: str, content: bytes) -> str:
    """Best-effort text extraction. Production-grade OCR/parsing not required
    per the assignment brief, so this covers the common demo formats:
    PDF, DOCX, TXT, EML (plain-text email)."""
    name = filename.lower()

    if name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    if name.endswith(".docx"):
        doc = Document(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs)

    if name.endswith(".txt") or name.endswith(".eml"):
        return content.decode("utf-8", errors="ignore")

    # Fallback: try plain decode
    return content.decode("utf-8", errors="ignore")

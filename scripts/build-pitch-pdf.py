"""Rebuild the one-page pitch from its HTML text; requires reportlab and Arial fonts."""
from html.parser import HTMLParser
from pathlib import Path
from xml.sax.saxutils import escape
import argparse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--font-dir', default='/System/Library/Fonts/Supplemental')
args = parser.parse_args()
font_dir = Path(args.font_dir)
pdfmetrics.registerFont(TTFont('Pitch', str(font_dir / 'Arial.ttf')))
pdfmetrics.registerFont(TTFont('Pitch-Bold', str(font_dir / 'Arial Bold.ttf')))
pdfmetrics.registerFontFamily('Pitch', normal='Pitch', bold='Pitch-Bold')

class TextBlocks(HTMLParser):
    def __init__(self):
        super().__init__(); self.blocks=[]; self.kind=None; self.parts=[]; self.skip=False
    def handle_starttag(self, tag, attrs):
        if tag in ('style','head'): self.skip=True
        if self.skip: return
        if tag in ('h1','h2','p','li'): self.kind=tag; self.parts=[]
        elif self.kind and tag=='b': self.parts.append('<b>')
    def handle_endtag(self, tag):
        if tag=='head': self.skip=False; return
        if self.skip: return
        if tag==self.kind:
            self.blocks.append((tag,''.join(self.parts))); self.kind=None
        elif self.kind and tag=='b': self.parts.append('</b>')
    def handle_data(self, value):
        if self.kind and not self.skip: self.parts.append(escape(value))

blocks=TextBlocks(); blocks.feed((root/'docs/pitch/pitch.html').read_text())
body=ParagraphStyle('Body',fontName='Pitch',fontSize=8.7,leading=11.2,textColor=colors.HexColor('#183536'),spaceAfter=4)
styles={
 'h1':ParagraphStyle('Title',parent=body,fontName='Pitch-Bold',fontSize=23,leading=28,textColor=colors.HexColor('#0f6668'),spaceAfter=7),
 'h2':ParagraphStyle('Section',parent=body,fontName='Pitch-Bold',fontSize=10.3,leading=13,textColor=colors.HexColor('#0f6668'),spaceBefore=7,spaceAfter=4),
 'p':body,
 'li':ParagraphStyle('List',parent=body,leftIndent=10,firstLineIndent=-7,spaceAfter=3),
}
story=[]
for tag,text in blocks.blocks:
    story.append(Paragraph(('• ' if tag=='li' else '')+text,styles[tag]))
out=root/'docs/pitch/ASHA-Voice-Copilot-pitch.pdf'
doc=SimpleDocTemplate(str(out),pagesize=A4,rightMargin=35,leftMargin=35,topMargin=30,bottomMargin=28,title='ASHA Voice Copilot - prototype pitch',author='ASHA Voice Copilot team')
doc.build(story)
print(out)

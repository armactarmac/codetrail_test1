#!/usr/bin/env python3
"""Advisory Committee Minutes of Meeting, August-December 2026. One month per page."""
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

STUDENT = "Arun"
ROLL = "23/189"
COURSE = "B.Sc. Physical Sciences with Computer Science (NEP)"
TOPIC = "CodeTrail: Intelligent Code Historical Analyzer"
SUPERVISOR = "Mr. Ashutosh Jaiswal"
COSUPERVISOR = "Mr. Amit Kumar"

MEETINGS = [
    {
        "month": "AUGUST",
        "when": "on 18th August 2026 at 12:00 pm",
        "room": "Room No. 218 (Lab-2)",
        "co_role": "Co-Supervisor",
        "paras": [
            "The meeting began with a discussion on the proposed topic, \u201cCodeTrail: Intelligent Code Historical Analyzer.\u201d The student explained that existing code-quality checkers and linters give one-time feedback: a file is scored once and nothing is remembered, so a developer never comes to know whether the same mistakes keep appearing again and again across submissions.",
            "The proposed solution is a web application where code is scored for errors and security flaws, and where every submission is stored so that patterns across submissions become visible. The scoring engine will run locally so that the tool remains fully usable without any internet connection or paid service, with an optional AI layer that explains the findings in plain language.",
            "It was discussed that the first version would focus on code quality and security findings rather than tracking every aspect of a developer\u2019s skill, and that the tool must remain fully usable without any API key. The committee advised the student to finalise the technology stack and plan the build in phases.",
        ],
    },
    {
        "month": "SEPTEMBER",
        "when": "in September 2026 at 12:00 pm",
        "room": "Room No. 217 (Lab-4)",
        "co_role": "Co-Supervisor",
        "paras": [
            "The student presented the proposed idea and its expected workflow in a group presentation held in front of the faculty members. The presentation focused on how the application could help developers move beyond one-time code checks by keeping a history of submissions and identifying recurring weaknesses.",
            "Different practical problems that the software could address were explored, including the inability of existing tools to track progress across submissions, the effort involved in manually reviewing repeated mistakes, and the need for plain-language explanations of code findings. The discussion also considered how the scoring engine could work entirely offline.",
            "The committee discussed the usefulness of the proposed application and advised the student to continue refining the scope, finalise the technology stack consisting of Next.js with TypeScript and Tailwind CSS for the interface, a local rule-based scoring engine and an optional AI layer, and begin building the application in phases.",
        ],
    },
    {
        "month": "OCTOBER",
        "when": "in October 2026 at 12:00 pm",
        "room": "Room No. 218 (Lab-2)",
        "co_role": "Co-Supervisor",
        "paras": [
            "The discussion focused on the progress of the core of the application. The student demonstrated the interactive code editor with a line-numbered gutter, language detection from the file extension, and file upload through drag-and-drop, along with the local scoring engine that checks bracket balance, hardcoded secrets, empty error handlers, HTML injection, shell execution and unencrypted HTTP, each finding reported by line, type and severity with a score out of 100.",
            "The student also explained the security guardrail that scans code against SQL injection and remote code execution patterns before analysis, and the optional AI connector in which the user\u2019s key is stored only in the browser\u2019s local storage and the best available model is discovered automatically, avoiding deprecated model names.",
            "The committee discussed the need for a proper set of test cases to verify the correctness of the scoring engine, and advised the student to add submission history tracking so that new code can be compared against past submissions, and to move submission storage to a proper database instead of keeping everything in the browser.",
        ],
    },
    {
        "month": "NOVEMBER",
        "when": "in November 2026 at 12:00 pm",
        "room": "Room No. 218 (Lab-2)",
        "co_role": "Co-Supervisor",
        "paras": [
            "The meeting focused on the history-tracking phase of the project. The student explained that submission storage had been moved to a database with tables for submissions, weakness tags and the links between them, and that each submission now keeps normalised tags so that recurring weaknesses become visible on a Student Profile view with skill breakdown bars and RESOLVED or REPEATED markers.",
            "The student also demonstrated GitHub sync for public repositories, in which the last five commits are fetched and scored once each with deduplication, and the deployment of the application to Cloudflare Workers with the database bound for both preview and production. The unauthenticated GitHub rate limit of 60 requests per hour and its effect on how much commit history could be synced were discussed.",
            "The committee discussed the security of the user-provided AI keys and the need to keep the application fully usable without any paid plan. The student was advised to plan GitHub authentication through OAuth to raise the rate limit and support private repositories, and to move the detection rules to AST-based parsing so that detections depend on the structure of the code rather than on text patterns.",
        ],
    },
    {
        "month": "DECEMBER",
        "when": "on 18th December 2026 at 10:30 am",
        "room": "Room No. 218 (Lab-II)",
        "co_role": "Co-Supervisor",
        "paras": [
            "The student gave a presentation on the current progress of the project and demonstrated the work completed so far, walking through the application from pasting or uploading code, through the scorecard, to the GitHub sync and the profile view. The discussion included a review of the synopsis and presentation slides (PPT), during which a few minor errors were identified and corrected.",
            "The student reported that the full test suite of nine fixture files across Python and JavaScript had been run and that the local scoring engine and the AI layer produce consistent results on the deployed version, and that the project documentation, covering the architecture, the scoring rules, the database design and the deployment setup, had been completed.",
            "The committee also discussed ways to improve the project presentation. In particular, the student was advised to include relevant screenshots of the application\u2019s user interface (UI) in the presentation so that the implemented features and workflow could be explained more clearly, and to refine the presentation materials in preparation for the project presentation.",
        ],
    },
]


def add_para(doc, text="", size=11, bold=False, align=None, before=0, after=4,
             style=None, justify=False, line=1.15):
    p = doc.add_paragraph(style=style)
    r = p.add_run(text)
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.name = 'Calibri'
    pf = p.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line
    if justify:
        pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if align is not None:
        pf.alignment = align
    return p


def detail_line(doc, label, value, after=2):
    p = doc.add_paragraph()
    r1 = p.add_run(label + ': ')
    r1.font.size = Pt(11)
    r1.font.bold = True
    r1.font.name = 'Calibri'
    r2 = p.add_run(value)
    r2.font.size = Pt(11)
    r2.font.name = 'Calibri'
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(after)
    pf.line_spacing = 1.15
    return p


def bullet(doc, text):
    p = doc.add_paragraph(style='List Bullet')
    r = p.add_run(text)
    r.font.size = Pt(11)
    r.font.name = 'Calibri'
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(2)
    pf.line_spacing = 1.15
    return p


def no_borders(table):
    tbl = table._tbl
    pr = tbl.tblPr
    borders = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        el = OxmlElement('w:' + edge)
        el.set(qn('w:val'), 'none')
        el.set(qn('w:sz'), '0')
        borders.append(el)
    pr.append(borders)


def signature_block(doc, co_role):
    doc.add_paragraph().paragraph_format.space_after = Pt(24)
    table = doc.add_table(rows=3, cols=3)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    no_borders(table)
    entries = [
        (SUPERVISOR, "Supervisor"),
        (COSUPERVISOR, co_role),
        (SUPERVISOR, "Teacher Incharge"),
    ]
    for col, (name, role) in enumerate(entries):
        pn = table.cell(1, col).paragraphs[0]
        rn = pn.add_run(name)
        rn.font.size = Pt(11)
        rn.font.bold = True
        rn.font.name = 'Calibri'
        pn.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pr = table.cell(2, col).paragraphs[0]
        rr = pr.add_run(role)
        rr.font.size = Pt(11)
        rr.font.name = 'Calibri'
        pr.alignment = WD_ALIGN_PARAGRAPH.CENTER


def meeting_page(doc, m, first):
    if not first:
        doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    add_para(doc, "Advisory Committee for Research", size=14, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, before=0, after=2)
    add_para(doc, "Department of Computer Science", size=12, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, after=2)
    add_para(doc, "Maharaja Agrasen College", size=12, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, after=2)
    add_para(doc, "MINUTES OF MEETING \u2013 " + m["month"], size=12, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, after=10)

    detail_line(doc, "Name of Student", STUDENT)
    detail_line(doc, "University Roll No", ROLL)
    detail_line(doc, "Course", COURSE)
    detail_line(doc, "Semester", "VII")
    detail_line(doc, "Year", "IV", after=8)

    add_para(doc, "A meeting of the Advisory Committee for Research for " + STUDENT +
             " was held " + m["when"] + " in " + m["room"] + ".", justify=True, after=4)
    add_para(doc, "The following members attended the meeting:", justify=True, after=2)
    bullet(doc, SUPERVISOR + " (Supervisor)")
    bullet(doc, COSUPERVISOR + " (" + m["co_role"] + ")")
    bullet(doc, STUDENT + " (" + ROLL + ") (Student, B.Sc. Physical Science \u2013 VII Semester)")

    add_para(doc, "The student presented the progress of the project work on the topic:",
             before=4, justify=True, after=2)
    add_para(doc, "\u201c" + TOPIC + "\u201d", size=12, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, after=6)

    for para in m["paras"]:
        add_para(doc, para, justify=True, after=5)

    signature_block(doc, m["co_role"])


def build():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.7)
    sec.bottom_margin = Cm(1.5)
    sec.left_margin = Cm(2.2)
    sec.right_margin = Cm(2.2)

    normal = doc.styles['Normal']
    normal.font.name = 'Calibri'
    normal.font.size = Pt(11)

    for i, m in enumerate(MEETINGS):
        meeting_page(doc, m, first=(i == 0))

    doc.save('/workspace/CodeTrail_MOM_Aug_Dec_2026.docx')
    print('saved')


build()

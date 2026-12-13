import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Papa from 'papaparse';
import { AnalysisResult, BrandingConfig, ExportFilters } from '../types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [15, 76, 92];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [Number.isNaN(r) ? 15 : r, Number.isNaN(g) ? 76 : g, Number.isNaN(b) ? 92 : b];
}

export function buildFilteredCsvBlob(
  analysis: AnalysisResult,
  branding: BrandingConfig,
  filters: ExportFilters
): { blob: Blob; fileName: string } {
  const metadataRows = [
    [branding.organizationName],
    [branding.subHeader],
    [`School: ${analysis.schoolName}`, `Center Code: ${analysis.schoolCenterCode}`, `Level: ${analysis.examLevel}`],
    [
      `Filter Sex: ${filters.sex}`,
      `Filter Division: ${filters.division}`,
      `Filter Subject: ${filters.subject}`,
      `Generated: ${new Date().toLocaleString()}`,
    ],
    [],
  ];

  const headers = [
    'Center Code',
    'Exam Number',
    'Candidate Name',
    'Sex',
    ...analysis.subjectNames,
    'Best 4 / Core',
    'CATS',
    'Grand Total',
    'Mean Score',
    'Division',
  ];

  const candidateRows = analysis.candidates.map((c) => [
    c.schoolCode,
    c.examNumber,
    c.name,
    c.sex,
    ...analysis.subjectNames.map((sub) => c.subjects[sub] ?? ''),
    c.bestFourTotal,
    c.catsTotal,
    c.grandTotal,
    c.meanScore,
    c.division,
  ]);

  const officialMftHeader = [
    'S/No', 'Subject',
    'Entered M', 'Entered F', 'Entered T',
    'Sat M', 'Sat F', 'Sat T',
    'Absent M', 'Absent F', 'Absent T',
    'Div 1 M', 'Div 1 F', 'Div 1 T',
    'Div 2 M', 'Div 2 F', 'Div 2 T',
    'Div 3 M', 'Div 3 F', 'Div 3 T',
    'Div 4 M', 'Div 4 F', 'Div 4 T',
    'Fail M', 'Fail F', 'Fail T',
    'Pass % 1-3 M', 'Pass % 1-3 F', 'Pass % 1-3 T',
  ];

  const subjectWiseRows = [
    [],
    ['SUBJECT-WISE RESULTS ANALYSIS'],
    officialMftHeader,
    ...analysis.subjectStats.map((s, idx) => [
      idx + 1,
      s.subject,
      s.entered.m, s.entered.f, s.entered.t,
      s.sat.m, s.sat.f, s.sat.t,
      s.absent.m, s.absent.f, s.absent.t,
      s.divisions.div1.m, s.divisions.div1.f, s.divisions.div1.t,
      s.divisions.div2.m, s.divisions.div2.f, s.divisions.div2.t,
      s.divisions.div3.m, s.divisions.div3.f, s.divisions.div3.t,
      s.divisions.div4.m, s.divisions.div4.f, s.divisions.div4.t,
      s.divisions.fail.m, s.divisions.fail.f, s.divisions.fail.t,
      s.pass1to3.m, s.pass1to3.f, s.pass1to3.t,
    ]),
  ];

  const schoolWiseHeader = ['S/N', 'School', ...officialMftHeader.slice(2)];
  const schoolWiseRows = [
    [],
    ['SCHOOL-WISE RESULTS ANALYSIS'],
    schoolWiseHeader,
    ...analysis.schoolBreakdown.map((r, idx) => [
      idx + 1,
      `${r.schoolName} (${r.schoolCode})`,
      r.entered.m, r.entered.f, r.entered.t,
      r.sat.m, r.sat.f, r.sat.t,
      r.absent.m, r.absent.f, r.absent.t,
      r.div1.m, r.div1.f, r.div1.t,
      r.div2.m, r.div2.f, r.div2.t,
      r.div3.m, r.div3.f, r.div3.t,
      r.div4.m, r.div4.f, r.div4.t,
      r.fail.m, r.fail.f, r.fail.t,
      r.pass1to3.m, r.pass1to3.f, r.pass1to3.t,
    ]),
  ];

  const csvString = Papa.unparse([
    ...metadataRows,
    ...subjectWiseRows,
    ...schoolWiseRows,
    [],
    ['CANDIDATE REGISTER'],
    headers,
    ...candidateRows,
  ]);
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const safeBase = analysis.schoolName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'Edulincore';
  return {
    blob,
    fileName: `${safeBase}_Results_Analysis.csv`,
  };
}

function drawGenderChartToDataUrl(analysis: AnalysisResult): string {
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = 380;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const stats = analysis.subjectStats.slice(0, 8);
  const padLeft = 60;
  const padRight = 30;
  const padTop = 55;
  const padBottom = 85;
  const chartW = canvas.width - padLeft - padRight;
  const chartH = canvas.height - padTop - padBottom;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Subject Pass Rate Comparison by Gender (%)', padLeft, 28);

  ctx.fillStyle = '#0F4C5C';
  ctx.fillRect(canvas.width - 210, 16, 14, 14);
  ctx.fillStyle = '#334155';
  ctx.font = '13px sans-serif';
  ctx.fillText('Girls', canvas.width - 190, 28);

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(canvas.width - 130, 16, 14, 14);
  ctx.fillStyle = '#334155';
  ctx.fillText('Boys', canvas.width - 110, 28);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  for (let p = 0; p <= 100; p += 25) {
    const y = padTop + chartH - (p / 100) * chartH;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + chartW, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${p}%`, padLeft - 8, y + 4);
  }

  if (stats.length === 0) return canvas.toDataURL('image/png');

  const groupW = chartW / stats.length;
  const barW = Math.min(26, groupW * 0.28);
  const gap = 6;

  stats.forEach((s, idx) => {
    const cx = padLeft + idx * groupW + groupW / 2;

    const gH = (Math.min(100, Math.max(0, s.femalePassRate)) / 100) * chartH;
    const gX = cx - barW - gap / 2;
    const gY = padTop + chartH - gH;
    ctx.fillStyle = '#0F4C5C';
    ctx.fillRect(gX, gY, barW, gH);

    const bH = (Math.min(100, Math.max(0, s.malePassRate)) / 100) * chartH;
    const bX = cx + gap / 2;
    const bY = padTop + chartH - bH;
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(bX, bY, barW, bH);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.femalePassRate.toFixed(1)}`, gX + barW / 2, gY - 5);
    ctx.fillText(`${s.malePassRate.toFixed(1)}`, bX + barW / 2, bY - 5);

    ctx.save();
    ctx.translate(cx, padTop + chartH + 14);
    ctx.rotate(-0.32);
    ctx.fillStyle = '#334155';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(s.subject.slice(0, 18), 0, 0);
    ctx.restore();
  });

  return canvas.toDataURL('image/png');
}

export function buildBrandedPdfBlob(
  analysis: AnalysisResult,
  branding: BrandingConfig,
  filters: ExportFilters,
  contextMeta?: { province?: string; district?: string; hierarchyTitle?: string }
): { blob: Blob; fileName: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const primaryRgb = hexToRgb(branding.primaryColor);
  const accentRgb = hexToRgb(branding.accentColor);
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(...accentRgb);
  doc.rect(0, 34, pageWidth, 2.2, 'F');

  let textStartX = 14;
  if (branding.logoDataUrl && branding.logoDataUrl.startsWith('data:image/')) {
    try {
      const imgFormat = branding.logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(branding.logoDataUrl, imgFormat, 14, 6, 20, 20);
      textStartX = 38;
    } catch {
      textStartX = 14;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(branding.organizationName || 'Edulincore Result Analyser', textStartX, 15, {
    maxWidth: pageWidth - textStartX - 14,
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(branding.subHeader || 'Academic Performance Analysis Report', textStartX, 21.5, {
    maxWidth: pageWidth - textStartX - 14,
  });

  doc.setFontSize(8.5);
  doc.text(
    `Generated ${new Date().toLocaleDateString()} · ${analysis.examLevel} · Center ${analysis.schoolCenterCode}`,
    textStartX,
    27.5,
    { maxWidth: pageWidth - textStartX - 14 }
  );

  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(contextMeta?.hierarchyTitle || analysis.schoolName, 14, y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const scopeParts = [
    contextMeta?.province ? `Province: ${contextMeta.province}` : '',
    contextMeta?.district ? `District: ${contextMeta.district}` : '',
    `Filters: Sex=${filters.sex}, Division=${filters.division}, Subject=${filters.subject}`,
  ].filter(Boolean);
  doc.text(scopeParts.join('  |  '), 14, y);

  y += 6;
  const kpis = [
    { label: 'Candidates', value: String(analysis.totalCandidates) },
    { label: 'Overall Pass Rate', value: `${analysis.passRate.toFixed(1)}%` },
    { label: 'Quality Pass Rate', value: `${analysis.qualityPassRate.toFixed(1)}%` },
    { label: 'Mean Score', value: `${analysis.meanScore.toFixed(1)}` },
  ];
  const boxW = (pageWidth - 28 - 9) / 4;
  kpis.forEach((k, idx) => {
    const x = 14 + idx * (boxW + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, boxW, 18, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 3.5, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...primaryRgb);
    doc.text(k.value, x + 3.5, y + 13.5);
  });

  y += 24;

  if (filters.includeCharts && analysis.subjectStats.length > 0) {
    const chartImg = drawGenderChartToDataUrl(analysis);
    if (chartImg) {
      doc.addImage(chartImg, 'PNG', 14, y, pageWidth - 28, 72);
      y += 77;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Division & Certification Breakdown', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Division', 'Females', 'Males', 'Total', 'Share %']],
    body: analysis.divisions.map((d) => [
      d.label,
      String(d.females),
      String(d.males),
      String(d.total),
      `${d.percentage.toFixed(1)}%`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: accentRgb, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  const afterDivY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 40;
  let nextY = afterDivY + 8;
  if (nextY > 235) {
    doc.addPage();
    nextY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Subject Gender-Disaggregated Performance', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Subject', 'Sat', 'Girls Pass %', 'Boys Pass %', 'Pass Rate %', 'Quality Pass %', 'Mean']],
    body: analysis.subjectStats.map((s) => [
      s.subject,
      String(s.totalCandidates),
      `${s.femalePassRate.toFixed(1)}%`,
      `${s.malePassRate.toFixed(1)}%`,
      `${s.overallPassRate.toFixed(1)}%`,
      `${s.overallQualityPassRate.toFixed(1)}%`,
      s.meanScore.toFixed(1),
    ]),
    theme: 'grid',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });

  if (filters.includeGuidanceNotes) {
    const afterSubY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || nextY + 40;
    let gY = afterSubY + 8;
    if (gY > 245) {
      doc.addPage();
      gY = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Guidance & Counselling Intervention Summary', 14, gY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const weakestSub = [...analysis.subjectStats].sort((a, b) => a.overallPassRate - b.overallPassRate)[0];
    const notes = [
      `• Quality Pass achieved by ${analysis.qualityPassCount} of ${analysis.totalCandidates} candidates (${analysis.qualityPassRate.toFixed(1)}%).`,
      weakestSub
        ? `• Priority subject requiring remedial support: ${weakestSub.subject} (${weakestSub.overallPassRate.toFixed(1)}% pass rate).`
        : '',
      `• Candidates flagged for Guidance & Counselling follow-up (Div 4 / Fail): ${analysis.atRiskCandidates.length}.`,
    ].filter(Boolean);
    doc.text(notes, 14, gY + 6, { maxWidth: pageWidth - 28 });
  }

  if (filters.includeCandidateTable && analysis.candidates.length > 0) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Filtered Candidate Register (${analysis.candidates.length} learners)`, 14, 18);

    const previewSubjects = analysis.subjectNames.slice(0, 6);
    autoTable(doc, {
      startY: 22,
      head: [['Exam No.', 'Name', 'Sex', ...previewSubjects, 'Total', 'Div']],
      body: analysis.candidates.slice(0, 250).map((c) => [
        c.examNumber,
        c.name.slice(0, 24),
        c.sex,
        ...previewSubjects.map((sub) => String(c.subjects[sub] ?? '-')),
        String(c.grandTotal),
        c.division,
      ]),
      theme: 'striped',
      headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7.5 },
      margin: { left: 14, right: 14 },
    });
  }

  if (analysis.subjectStats.length > 0 || analysis.schoolBreakdown.length > 0) {
    doc.addPage('a4', 'landscape');
    const landW = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('MINISTRY OF EDUCATION · DETAILED RESULTS ANALYSIS', landW / 2, 13, { align: 'center' });
    doc.setFontSize(9);
    doc.setTextColor(...primaryRgb);
    doc.text(`${analysis.examLevel} · ${analysis.schoolName}`, landW / 2, 18.5, { align: 'center' });

    const mftCols = [
      'Ent M', 'Ent F', 'Ent T',
      'Sat M', 'Sat F', 'Sat T',
      'Abs M', 'Abs F', 'Abs T',
      'D1 M', 'D1 F', 'D1 T',
      'D2 M', 'D2 F', 'D2 T',
      'D3 M', 'D3 F', 'D3 T',
      'D4 M', 'D4 F', 'D4 T',
      'Fail M', 'Fail F', 'Fail T',
      'P1-3 M%', 'P1-3 F%', 'P1-3 T%',
    ];

    autoTable(doc, {
      startY: 23,
      head: [['S/No', 'Subject', ...mftCols]],
      body: analysis.subjectStats.map((s, idx) => [
        String(idx + 1),
        s.subject.slice(0, 18),
        String(s.entered.m), String(s.entered.f), String(s.entered.t),
        String(s.sat.m), String(s.sat.f), String(s.sat.t),
        String(s.absent.m), String(s.absent.f), String(s.absent.t),
        String(s.divisions.div1.m), String(s.divisions.div1.f), String(s.divisions.div1.t),
        String(s.divisions.div2.m), String(s.divisions.div2.f), String(s.divisions.div2.t),
        String(s.divisions.div3.m), String(s.divisions.div3.f), String(s.divisions.div3.t),
        String(s.divisions.div4.m), String(s.divisions.div4.f), String(s.divisions.div4.t),
        String(s.divisions.fail.m), String(s.divisions.fail.f), String(s.divisions.fail.t),
        `${s.pass1to3.m.toFixed(1)}%`, `${s.pass1to3.f.toFixed(1)}%`, `${s.pass1to3.t.toFixed(1)}%`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 5.5, cellPadding: 1 },
      bodyStyles: { fontSize: 5.5, cellPadding: 1 },
      margin: { left: 8, right: 8 },
    });

    const afterSubLandY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 90) + 8;

    autoTable(doc, {
      startY: afterSubLandY,
      head: [['S/N', 'School', ...mftCols]],
      body: analysis.schoolBreakdown.map((r, idx) => [
        String(idx + 1),
        r.schoolName.slice(0, 20),
        String(r.entered.m), String(r.entered.f), String(r.entered.t),
        String(r.sat.m), String(r.sat.f), String(r.sat.t),
        String(r.absent.m), String(r.absent.f), String(r.absent.t),
        String(r.div1.m), String(r.div1.f), String(r.div1.t),
        String(r.div2.m), String(r.div2.f), String(r.div2.t),
        String(r.div3.m), String(r.div3.f), String(r.div3.t),
        String(r.div4.m), String(r.div4.f), String(r.div4.t),
        String(r.fail.m), String(r.fail.f), String(r.fail.t),
        `${r.pass1to3.m.toFixed(1)}%`, `${r.pass1to3.f.toFixed(1)}%`, `${r.pass1to3.t.toFixed(1)}%`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: accentRgb, textColor: 255, fontSize: 5.5, cellPadding: 1 },
      bodyStyles: { fontSize: 5.5, cellPadding: 1 },
      margin: { left: 8, right: 8 },
    });
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const curW = doc.internal.pageSize.getWidth();
    const curH = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      branding.footerText || 'Edulincore Result Analyser',
      14,
      curH - 8
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      curW - 32,
      curH - 8
    );
  }

  const blob = doc.output('blob');
  const safeBase = analysis.schoolName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'Edulincore';
  return {
    blob,
    fileName: `${safeBase}_Report.pdf`,
  };
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

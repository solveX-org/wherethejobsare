import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Export city roles data to Excel
 */
export function exportCityRolesToExcel(
  cityName: string,
  roles: any[],
  kpis?: {
    total_jobs: number;
    top_category: string;
    fastest_growing_role: string;
    median_salary?: number;
  }
) {
  const workbook = XLSX.utils.book_new();

  // Create KPIs sheet if data provided
  if (kpis) {
    const kpiData = [
      ['Metric', 'Value'],
      ['City', cityName],
      ['Total Jobs', kpis.total_jobs.toLocaleString()],
      ['Top Category', kpis.top_category],
      ['Fastest Growing Role', kpis.fastest_growing_role],
      ['Median Salary', kpis.median_salary ? `£${Math.round(kpis.median_salary).toLocaleString()}` : 'N/A'],
    ];
    const kpiSheet = XLSX.utils.aoa_to_sheet(kpiData);
    XLSX.utils.book_append_sheet(workbook, kpiSheet, 'Summary');
  }

  // Create roles sheet
  const rolesData = [
    ['Rank', 'Role', 'Category', 'Relevance Score', 'Job Count', 'Job Share (%)', 'Trend (6m)', 'Median Salary'],
    ...roles.map((role) => [
      role.rank || '',
      role.role,
      role.category,
      role.relevance_score ? role.relevance_score.toFixed(1) : '',
      role.job_count || 0,
      role.job_share ? role.job_share.toFixed(2) : '',
      role.trend_6m ? `${(role.trend_6m * 100).toFixed(1)}%` : 'N/A',
      role.salary_median ? `£${Math.round(role.salary_median).toLocaleString()}` : 'N/A',
    ]),
  ];

  const rolesSheet = XLSX.utils.aoa_to_sheet(rolesData);

  // Set column widths
  rolesSheet['!cols'] = [
    { wch: 6 },  // Rank
    { wch: 30 }, // Role
    { wch: 25 }, // Category
    { wch: 16 }, // Relevance Score
    { wch: 12 }, // Job Count
    { wch: 14 }, // Job Share
    { wch: 12 }, // Trend
    { wch: 15 }, // Salary
  ];

  XLSX.utils.book_append_sheet(workbook, rolesSheet, 'Roles');

  // Generate file
  const fileName = `${cityName.replace(/\s+/g, '_')}_Roles_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

/**
 * Export role cities data to Excel
 */
export function exportRoleCitiesToExcel(
  roleName: string,
  roleCategory: string,
  cities: any[],
  summary?: {
    total_jobs: number;
    avg_salary?: number;
    overall_trend_6m?: number;
  }
) {
  const workbook = XLSX.utils.book_new();

  // Create summary sheet if data provided
  if (summary) {
    const summaryData = [
      ['Metric', 'Value'],
      ['Role', roleName],
      ['Category', roleCategory],
      ['Total Jobs (All Cities)', summary.total_jobs.toLocaleString()],
      ['Average Salary', summary.avg_salary ? `£${Math.round(summary.avg_salary).toLocaleString()}` : 'N/A'],
      ['Overall Trend (6m)', summary.overall_trend_6m ? `${(summary.overall_trend_6m * 100).toFixed(1)}%` : 'N/A'],
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
  }

  // Create cities sheet
  const citiesData = [
    ['City', 'Job Count', 'Job Share (%)', 'Relevance Score', 'Median Salary', 'Trend (6m)'],
    ...cities.map((city) => [
      city.city_name || city.name,
      city.job_count || 0,
      city.job_share ? city.job_share.toFixed(2) : '',
      city.relevance_score ? city.relevance_score.toFixed(1) : '',
      city.salary_median ? `£${Math.round(city.salary_median).toLocaleString()}` : 'N/A',
      city.trend_6m ? `${(city.trend_6m * 100).toFixed(1)}%` : 'N/A',
    ]),
  ];

  const citiesSheet = XLSX.utils.aoa_to_sheet(citiesData);

  // Set column widths
  citiesSheet['!cols'] = [
    { wch: 20 }, // City
    { wch: 12 }, // Job Count
    { wch: 14 }, // Job Share
    { wch: 16 }, // Relevance Score
    { wch: 15 }, // Salary
    { wch: 12 }, // Trend
  ];

  XLSX.utils.book_append_sheet(workbook, citiesSheet, 'Cities');

  // Generate file
  const fileName = `${roleName.replace(/\s+/g, '_')}_Cities_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

/**
 * Export city comparison data to Excel
 */
export function exportCityComparisonToExcel(
  cities: Array<{
    name: string;
    slug: string;
    total_jobs: number;
    top_roles: any[];
  }>
) {
  const workbook = XLSX.utils.book_new();

  // Create summary sheet
  const summaryData = [
    ['City', 'Total Jobs', 'Top Category', 'Top Role'],
    ...cities.map((city) => [
      city.name,
      city.total_jobs.toLocaleString(),
      city.top_roles[0]?.category || 'N/A',
      city.top_roles[0]?.role || 'N/A',
    ]),
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
  summarySheet['!cols'] = [
    { wch: 20 }, // City
    { wch: 12 }, // Total Jobs
    { wch: 25 }, // Top Category
    { wch: 30 }, // Top Role
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

  // Create a sheet for each city's top roles
  cities.forEach((city) => {
    const cityRolesData = [
      ['Rank', 'Role', 'Category', 'Relevance Score', 'Job Count', 'Job Share (%)', 'Median Salary'],
      ...city.top_roles.slice(0, 20).map((role) => [
        role.rank || '',
        role.role,
        role.category,
        role.relevance_score ? role.relevance_score.toFixed(1) : '',
        role.job_count || 0,
        role.job_share ? role.job_share.toFixed(2) : '',
        role.salary_median ? `£${Math.round(role.salary_median).toLocaleString()}` : 'N/A',
      ]),
    ];

    const citySheet = XLSX.utils.aoa_to_sheet(cityRolesData);
    citySheet['!cols'] = [
      { wch: 6 },  // Rank
      { wch: 30 }, // Role
      { wch: 25 }, // Category
      { wch: 16 }, // Relevance Score
      { wch: 12 }, // Job Count
      { wch: 14 }, // Job Share
      { wch: 15 }, // Salary
    ];

    // Sanitize sheet name (max 31 chars, no special chars)
    const sheetName = city.name.substring(0, 31).replace(/[:\\/?*\[\]]/g, '');
    XLSX.utils.book_append_sheet(workbook, citySheet, sheetName);
  });

  // Generate file
  const cityNames = cities.map(c => c.name).join('_vs_');
  const fileName = `City_Comparison_${cityNames.substring(0, 50)}_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

// ============================================
// PDF Export Functions
// ============================================

/**
 * Export city roles data to PDF
 */
export function exportCityRolesToPDF(
  cityName: string,
  roles: any[],
  kpis?: {
    total_jobs: number;
    top_category: string;
    fastest_growing_role: string;
    median_salary?: number;
  }
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(`${cityName} Market Dashboard`, 14, 20);

  // Subtitle
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, 14, 27);
  doc.setTextColor(0);

  let yPosition = 35;

  // KPIs Summary
  if (kpis) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Key Performance Indicators', 14, yPosition);
    yPosition += 10;

    autoTable(doc, {
      startY: yPosition,
      head: [['Metric', 'Value']],
      body: [
        ['Total Jobs', kpis.total_jobs.toLocaleString()],
        ['Top Category', kpis.top_category],
        ['Fastest Growing Role', kpis.fastest_growing_role],
        ['Median Salary', kpis.median_salary ? `£${Math.round(kpis.median_salary).toLocaleString()}` : 'N/A'],
      ],
      theme: 'grid',
      headStyles: { fillColor: [19, 127, 236], fontSize: 10 },
      styles: { fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 60 },
        1: { cellWidth: 'auto' },
      },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 15;
  }

  // Roles Table
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Top Roles', 14, yPosition);
  yPosition += 5;

  const tableData = roles.slice(0, 30).map((role) => [
    role.rank || '',
    role.role,
    role.category,
    role.relevance_score ? role.relevance_score.toFixed(1) : '',
    (role.job_count || 0).toLocaleString(),
    role.job_share ? role.job_share.toFixed(1) + '%' : '',
    role.trend_6m ? `${(role.trend_6m * 100).toFixed(1)}%` : 'N/A',
    role.salary_median ? `£${Math.round(role.salary_median / 1000)}K` : 'N/A',
  ]);

  autoTable(doc, {
    startY: yPosition + 5,
    head: [['Rank', 'Role', 'Category', 'Score', 'Jobs', 'Share', 'Trend', 'Salary']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [19, 127, 236], fontSize: 8 },
    styles: { fontSize: 7, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 12 },
      1: { cellWidth: 40 },
      2: { cellWidth: 35 },
      3: { cellWidth: 15 },
      4: { cellWidth: 15 },
      5: { cellWidth: 15 },
      6: { cellWidth: 15 },
      7: { cellWidth: 18 },
    },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `WhereTheJobsAre - Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  // Save
  const fileName = `${cityName.replace(/\s+/g, '_')}_Roles_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

/**
 * Export role cities data to PDF
 */
export function exportRoleCitiesToPDF(
  roleName: string,
  roleCategory: string,
  cities: any[],
  summary?: {
    total_jobs: number;
    avg_salary?: number;
    overall_trend_6m?: number;
  }
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(`${roleName}`, 14, 20);

  // Subtitle
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`${roleCategory}`, 14, 28);

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, 14, 35);
  doc.setTextColor(0);

  let yPosition = 43;

  // Summary
  if (summary) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Summary', 14, yPosition);
    yPosition += 10;

    autoTable(doc, {
      startY: yPosition,
      head: [['Metric', 'Value']],
      body: [
        ['Total Jobs (All Cities)', summary.total_jobs.toLocaleString()],
        ['Average Salary', summary.avg_salary ? `£${Math.round(summary.avg_salary).toLocaleString()}` : 'N/A'],
        ['Overall Trend (6m)', summary.overall_trend_6m ? `${(summary.overall_trend_6m * 100).toFixed(1)}%` : 'N/A'],
      ],
      theme: 'grid',
      headStyles: { fillColor: [19, 127, 236], fontSize: 10 },
      styles: { fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 60 },
        1: { cellWidth: 'auto' },
      },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 15;
  }

  // Cities Table
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Cities Breakdown', 14, yPosition);
  yPosition += 5;

  const tableData = cities.map((city) => [
    city.city_name || city.name,
    (city.job_count || 0).toLocaleString(),
    city.job_share ? city.job_share.toFixed(1) + '%' : '',
    city.relevance_score ? city.relevance_score.toFixed(1) : '',
    city.salary_median ? `£${Math.round(city.salary_median / 1000)}K` : 'N/A',
    city.trend_6m ? `${(city.trend_6m * 100).toFixed(1)}%` : 'N/A',
  ]);

  autoTable(doc, {
    startY: yPosition + 5,
    head: [['City', 'Jobs', 'Share', 'Score', 'Salary', 'Trend']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [19, 127, 236], fontSize: 9 },
    styles: { fontSize: 8, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 25 },
      2: { cellWidth: 20 },
      3: { cellWidth: 20 },
      4: { cellWidth: 25 },
      5: { cellWidth: 20 },
    },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `WhereTheJobsAre - Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  // Save
  const fileName = `${roleName.replace(/\s+/g, '_')}_Cities_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

/**
 * Export city comparison data to PDF
 */
export function exportCityComparisonToPDF(
  cities: Array<{
    name: string;
    slug: string;
    total_jobs: number;
    top_roles: any[];
  }>
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('City Market Comparison', 14, 20);

  // Subtitle
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, 14, 27);
  doc.setTextColor(0);

  let yPosition = 37;

  // Summary Table
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Summary', 14, yPosition);
  yPosition += 5;

  const summaryData = cities.map((city) => [
    city.name,
    city.total_jobs.toLocaleString(),
    city.top_roles[0]?.category || 'N/A',
    city.top_roles[0]?.role || 'N/A',
  ]);

  autoTable(doc, {
    startY: yPosition + 5,
    head: [['City', 'Total Jobs', 'Top Category', 'Top Role']],
    body: summaryData,
    theme: 'grid',
    headStyles: { fillColor: [19, 127, 236], fontSize: 9 },
    styles: { fontSize: 8, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 35 },
      1: { cellWidth: 25 },
      2: { cellWidth: 45 },
      3: { cellWidth: 65 },
    },
  });

  yPosition = (doc as any).lastAutoTable.finalY + 15;

  // Top Roles for Each City
  cities.forEach((city, index) => {
    // Add new page for each city after the first
    if (index > 0) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`${city.name} - Top Roles`, 14, yPosition);
    yPosition += 5;

    const rolesData = city.top_roles.slice(0, 15).map((role) => [
      role.rank || '',
      role.role,
      role.category,
      role.relevance_score ? role.relevance_score.toFixed(1) : '',
      (role.job_count || 0).toLocaleString(),
      role.job_share ? role.job_share.toFixed(1) + '%' : '',
      role.salary_median ? `£${Math.round(role.salary_median / 1000)}K` : 'N/A',
    ]);

    autoTable(doc, {
      startY: yPosition + 5,
      head: [['#', 'Role', 'Category', 'Score', 'Jobs', 'Share', 'Salary']],
      body: rolesData,
      theme: 'striped',
      headStyles: { fillColor: [19, 127, 236], fontSize: 8 },
      styles: { fontSize: 7, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 50 },
        2: { cellWidth: 40 },
        3: { cellWidth: 15 },
        4: { cellWidth: 18 },
        5: { cellWidth: 15 },
        6: { cellWidth: 20 },
      },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 15;
  });

  // Footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `WhereTheJobsAre - Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  // Save
  const cityNames = cities.map(c => c.name).join('_vs_');
  const fileName = `City_Comparison_${cityNames.substring(0, 50)}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

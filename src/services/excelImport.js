// Excel (XLSX) and CSV import engine.
// Workflow: parse -> map columns -> validate -> detect duplicates -> report.

// ---- CSV parser (handles quotes, commas, newlines) ----
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = []; field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

// ---- XLSX parser ----
export function parseWorkbook(buffer) {
  try {
    // eslint-disable-next-line global-require
    const XLSX = require('xlsx');
    const wb = XLSX.read(buffer, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1 });
  } catch (e) {
    throw new Error('Could not parse XLSX file: ' + e.message);
  }
}

// ---- Column mapping ----
export const ENTITY_FIELDS = {
  teachers: {
    name: ['name', 'full name', 'teacher name', 'الاسم', 'اسم المعلم'],
    email: ['email', 'البريد'],
    phone: ['phone', 'mobile', 'هاتف'],
    subject: ['subject', 'specialization', 'المادة'],
  },
  students: {
    name: ['name', 'student name', 'الاسم', 'اسم الطالب'],
    email: ['email', 'البريد'],
    class: ['class', 'grade', 'الفصل'],
    section: ['section', 'الشعبة'],
    code: ['code', 'student code', 'الرمز'],
  },
  classes: {
    name: ['name', 'class', 'الفصل'],
    stage: ['stage', 'المرحلة'],
    year: ['year', 'grade', 'الصف'],
  },
  sections: {
    name: ['name', 'section', 'الشعبة'],
    class: ['class', 'الفصل'],
  },
  subjects: {
    name: ['name', 'subject', 'المادة'],
    code: ['code', 'الرمز'],
  },
  assignments: {
    teacher: ['teacher', 'teacher email', 'المعلم'],
    subject: ['subject', 'المادة'],
    class: ['class', 'الفصل'],
    section: ['section', 'الشعبة'],
  },
};

export function mapHeaders(entityType, headers) {
  const fields = ENTITY_FIELDS[entityType];
  const mapping = {};
  headers.forEach((h, i) => {
    const norm = String(h || '').trim().toLowerCase();
    for (const [key, aliases] of Object.entries(fields)) {
      if (aliases.some((a) => norm === a.toLowerCase() || norm.includes(a.toLowerCase()))) {
        if (!mapping[key]) mapping[key] = i;
      }
    }
  });
  return mapping;
}

// ---- Validation ----
export function validateImport(entityType, rows, existing = {}) {
  const errors = [];
  const warnings = [];
  const records = [];
  const seen = {};

  if (!rows.length) return { records, errors: [{ row: 0, message: 'File is empty' }], warnings, duplicates: [] };

  const headers = rows[0].map((h) => String(h || '').trim());
  const mapping = mapHeaders(entityType, headers);
  const requiredFields = entityType === 'classes' ? ['name'] : entityType === 'sections' ? ['name', 'class']
    : entityType === 'subjects' ? ['name'] : entityType === 'assignments' ? ['teacher', 'subject', 'class']
    : ['name', 'email'];

  const missing = requiredFields.filter((f) => mapping[f] === undefined);
  if (missing.length) {
    return {
      records, duplicates: [],
      errors: [{ row: 0, message: `Missing required columns: ${missing.join(', ')}` }],
      warnings,
    };
  }

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const rec = {};
    let rowError = false;
    for (const [key, idx] of Object.entries(mapping)) {
      rec[key] = cells[idx] !== undefined ? String(cells[idx]).trim() : '';
    }
    // per-entity validation
    if (entityType === 'teachers' || entityType === 'students') {
      if (!rec.name) { errors.push({ row: r + 1, message: 'Missing name' }); rowError = true; }
      if (!rec.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rec.email)) {
        errors.push({ row: r + 1, message: `Invalid email: ${rec.email || '(empty)'}` }); rowError = true;
      }
    }
    if (entityType === 'assignments') {
      if (!rec.teacher || !rec.subject || !rec.class) {
        errors.push({ row: r + 1, message: 'Teacher, subject and class are required' }); rowError = true;
      }
    }
    if (rowError) continue;

    // duplicate detection
    const dupKey = entityType === 'teachers' || entityType === 'students' ? rec.email : rec.name;
    if (seen[dupKey]) {
      warnings.push({ row: r + 1, message: `Duplicate ${dupKey} skipped` });
      continue;
    }
    if (existing[dupKey]) {
      warnings.push({ row: r + 1, message: `Already exists: ${dupKey}` });
      continue;
    }
    seen[dupKey] = true;
    records.push(rec);
  }

  return { records, errors, warnings, duplicates: [] };
}

// ---- Sample templates ----
export function sampleTemplate(entityType) {
  const lines = { header: '', sample: '' };
  if (entityType === 'teachers') {
    lines.header = 'name,email,phone,subject';
    lines.sample = 'Mona Ali,mona@school.com,01000000000,Math\nKhaled Omar,khaled@school.com,01000000001,Science';
  } else if (entityType === 'students') {
    lines.header = 'name,email,class,section,code';
    lines.sample = 'Youssef Ahmed,youssef@school.com,4A,A,STU1000\nMariam Khaled,mariam@school.com,4A,A,STU1001';
  } else if (entityType === 'classes') {
    lines.header = 'name,stage,year';
    lines.sample = '4A,Primary,4\n7A,Preparatory,7';
  } else if (entityType === 'sections') {
    lines.header = 'name,class';
    lines.sample = 'A,4A\nB,4A';
  } else if (entityType === 'subjects') {
    lines.header = 'name,code';
    lines.sample = 'Math,MATH\nScience,SCI';
  } else if (entityType === 'assignments') {
    lines.header = 'teacher,subject,class,section';
    lines.sample = 'mona@school.com,Math,4A,A\nkhaled@school.com,Science,4A,A';
  }
  return `${lines.header}\n${lines.sample}`;
}

export default { parseCSV, parseWorkbook, mapHeaders, validateImport, sampleTemplate };

export interface UeabDepartment {
  name: string;
  majors: string[];
  minors: string[];
}

export interface UeabSchool {
  name: string;
  departments: UeabDepartment[];
}

export const UEAB_SCHOOLS: UeabSchool[] = [
  {
    name: 'School of Business',
    departments: [
      {
        name: 'Department of Accounting',
        majors: ['BBA Accounting', 'BBA Finance'],
        minors: ['Minor in Accounting', 'Minor in Finance'],
      },
      {
        name: 'Department of Information Systems and Computing',
        majors: [
          'Bachelor of Business Information Technology (BBIT)',
          'BSc Software Engineering',
          'BSc Networking and Communication Systems',
        ],
        minors: [],
      },
      {
        name: 'Department of Management',
        majors: [
          'BBA Management',
          'BBA Marketing',
          'BBA Office Administration',
        ],
        minors: [
          'Minor in Economics',
          'Minor in Management',
          'Minor in Marketing',
        ],
      },
    ],
  },
  {
    name: 'School of Education, Humanities and Social Sciences',
    departments: [
      {
        name: 'Department of Education',
        majors: [
          'BEd (Arts) - English Language',
          'BEd (Arts) - Literature',
          'BEd (Arts) - Kiswahili',
          'BEd (Arts) - Religion',
          'BEd (Arts) - History',
          'BEd (Arts) - Geography',
          'BEd (Sciences) - Mathematics',
          'BEd (Sciences) - Biology',
          'BEd (Sciences) - Home Science',
          'BEd (Sciences) - Chemistry',
          'BEd (Sciences) - Agriculture',
          'BEd (Sciences) - Physics',
          'Upgrading P1 to Bachelor of Education (BEd)',
        ],
        minors: [],
      },
      {
        name: 'Department of Humanities and Social Sciences',
        majors: [
          'BA Counseling Psychology',
          'BA Development Studies',
          'BA English',
          'BA French',
          'BA/BSc Geography',
          'BA History',
          'BA Kiswahili',
          'BA Journalism and Mass Communication (Print Media Specialization)',
          'BA Journalism and Mass Communication (Electronic Media Specialization)',
          'BA Journalism and Mass Communication (Public Relations and Advertising)',
          'BA Music',
          'Bachelor of Music in Music Education (BMus.Mus.Ed)',
        ],
        minors: [
          'Minor in Counseling Psychology',
          'Minor in Development Studies',
          'Minor in Electronic Media',
          'Minor in English',
          'Minor in Environmental Studies',
          'Minor in French',
          'Minor in Geographic Information Systems (GIS)',
          'Minor in Geography',
          'Minor in Health Psychology',
          'Minor in History',
          'Minor in Kiswahili',
          'Minor in Literature',
          'Minor in Music',
          'Minor in Political Science',
          'Minor in Print Media',
          'Minor in Psychology',
          'Minor in Public Relations and Advertising',
          'Minor in Social Work',
        ],
      },
      {
        name: 'Department of Theology and Religious Studies',
        majors: ['BA Theology', 'BA Religion'],
        minors: ['Minor in Religion'],
      },
    ],
  },
  {
    name: 'School of Health Sciences',
    departments: [
      {
        name: 'Department of Medical Laboratory Science',
        majors: ['BSc Medical Laboratory Science'],
        minors: [],
      },
      {
        name: 'Department of Public Health',
        majors: ['BSc Public Health'],
        minors: ['Minor in Public Health'],
      },
    ],
  },
  {
    name: 'School of Nursing',
    departments: [
      {
        name: 'Department of Nursing',
        majors: ['BSN Nursing'],
        minors: [],
      },
    ],
  },
  {
    name: 'School of Science and Technology',
    departments: [
      {
        name: 'Department of Biological Sciences and Agriculture',
        majors: [
          'BSc Agriculture (Animal Science Option)',
          'BSc Agriculture (Crop and Soil Science Option)',
          'BSc Agriculture (General Option)',
          'BSc Agriculture (Horticulture Option)',
          'BSc Agribusiness',
          'BSc Agriculture Technology',
          'BSc Biology',
          'BSc Bio-Medical Science',
          'BSc Biotechnology',
          'BSc Environmental Conservation',
        ],
        minors: ['Minor in Agriculture', 'Minor in Biology'],
      },
      {
        name: 'Department of Foods, Nutrition and Dietetics',
        majors: [
          'BSc Hotel and Hospitality Management',
          'BSc Fashion and Textile Design',
          'BSc Foods, Nutrition, and Dietetics',
        ],
        minors: [
          'Minor in Hotel and Hospitality Management',
          'Minor in Foods, Nutrition and Dietetics',
          'Minor in Fashion and Textile Design',
        ],
      },
      {
        name: 'Department of Mathematics, Chemistry and Physics',
        majors: [
          'BSc Chemistry (Analytical Chemistry)',
          'BSc Chemistry (Analytical Chemistry with Management)',
          'BSc Chemistry (Biochemistry)',
          'BSc Chemistry (Industrial Chemistry)',
          'BSc Chemistry (Industrial Chemistry with Management)',
          'BSc Chemistry (General Chemistry)',
          'BSc Mathematics',
        ],
        minors: [
          'Minor in Analytical Chemistry',
          'Minor in Biochemistry',
          'Minor in General Chemistry',
          'Minor in Industrial Chemistry',
          'Minor in Mathematics',
          'Minor in Physics',
          'Minor in Applied Statistics',
        ],
      },
      {
        name: 'Department of Technology and Applied Sciences',
        majors: [
          'BSc Automotive Technology',
          'BSc Electronics Technology (Communication Electronics)',
          'BSc Electronics Technology (Industrial Electronics)',
        ],
        minors: ['Minor in Electronics Technology'],
      },
    ],
  },
];

export const ALL_UEAB_DEPARTMENTS: string[] = UEAB_SCHOOLS.flatMap((school) =>
  school.departments.map((dept) => dept.name)
);

export const ALL_UEAB_MAJORS: string[] = UEAB_SCHOOLS.flatMap((school) =>
  school.departments.flatMap((dept) => dept.majors)
);

export const ALL_UEAB_MINORS: string[] = UEAB_SCHOOLS.flatMap((school) =>
  school.departments.flatMap((dept) => dept.minors)
);

export function findSchoolByDepartment(departmentName: string): string {
  for (const school of UEAB_SCHOOLS) {
    if (school.departments.some((d) => d.name === departmentName)) {
      return school.name;
    }
  }
  return '';
}

export function findSchoolAndDepartmentByCourse(courseName: string): {
  school: string;
  department: string;
} | null {
  for (const school of UEAB_SCHOOLS) {
    for (const dept of school.departments) {
      if (dept.majors.includes(courseName) || dept.minors.includes(courseName)) {
        return { school: school.name, department: dept.name };
      }
    }
  }
  return null;
}

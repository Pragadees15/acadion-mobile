import {
  getAttendance,
  getCalendar,
  getCourse,
  getMarks,
  getTimetable,
  getUserInfo,
} from 'srm-academia-api';

export const AcademiaApi = {
  getUserInfo: async (cookies: string) => getUserInfo(cookies),
  getAttendance: async (cookies: string) => getAttendance(cookies),
  getMarks: async (cookies: string) => getMarks(cookies),
  getTimetable: async (cookies: string) => getTimetable(cookies),
  getCalendar: async (cookies: string) => getCalendar(cookies),
  getCourse: async (cookies: string) => getCourse(cookies),
};



/**
 * Centralized attendance data parsing utilities
 * Ensures consistency across all services and prevents parsing discrepancies
 */

/**
 * Parse a number from various input types (string, number, null, undefined)
 * @param value Input value to parse
 * @returns Parsed number or 0 if invalid
 */
export function parseAttendanceNumber(value: any): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  
  if (typeof value === 'string') {
    // Remove all non-digit characters except decimal point and minus sign
    const cleaned = value.replace(/[^\d.-]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  
  return 0;
}

/**
 * Parse attendance percentage from various input types
 * @param value Input value to parse (e.g., "75.5%", "75.5", 75.5)
 * @returns Parsed percentage as number (0-100) or 0 if invalid
 */
export function parseAttendancePercent(value: any): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0;
  }
  
  if (typeof value === 'string') {
    // Remove all non-digit characters except decimal point and minus sign
    const cleaned = value.replace(/[^\d.-]/g, '');
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed)) {
      return Math.min(Math.max(parsed, 0), 100);
    }
  }
  
  return 0;
}

/**
 * Calculate attended classes from conducted and absent counts
 * @param conducted Total classes conducted
 * @param absent Total classes absent
 * @returns Number of classes attended
 */
export function calculateAttendedClasses(conducted: number, absent: number): number {
  const conductedNum = parseAttendanceNumber(conducted);
  const absentNum = parseAttendanceNumber(absent);
  return Math.max(0, conductedNum - absentNum);
}

/**
 * Calculate attendance percentage from conducted and absent counts
 * @param conducted Total classes conducted
 * @param absent Total classes absent
 * @returns Attendance percentage (0-100)
 */
export function calculateAttendancePercent(conducted: number, absent: number): number {
  const conductedNum = parseAttendanceNumber(conducted);
  const absentNum = parseAttendanceNumber(absent);
  
  if (conductedNum === 0) {
    return 0;
  }
  
  const attended = Math.max(0, conductedNum - absentNum);
  const percent = (attended / conductedNum) * 100;
  return Math.min(Math.max(percent, 0), 100);
}

/**
 * Parse attendance row data into standardized format
 * @param row Raw attendance row from API
 * @returns Standardized attendance data
 */
export function parseAttendanceRow(row: any): {
  courseCode: string;
  courseTitle: string;
  courseSlot: string;
  conducted: number;
  absent: number;
  percent: number;
  attended: number;
} {
  const courseCode = String(row.courseCode || '').trim();
  const courseTitle = String(row.courseTitle || '').trim();
  const courseSlot = String(row.courseSlot || '').trim();
  
  const conducted = parseAttendanceNumber(row.courseConducted);
  const absent = parseAttendanceNumber(row.courseAbsent);
  
  // Use provided percentage if available, otherwise calculate it
  const providedPercent = parseAttendancePercent(row.courseAttendance);
  const calculatedPercent = calculateAttendancePercent(conducted, absent);
  const percent = providedPercent > 0 ? providedPercent : calculatedPercent;
  
  const attended = calculateAttendedClasses(conducted, absent);
  
  return {
    courseCode,
    courseTitle,
    courseSlot,
    conducted,
    absent,
    percent,
    attended,
  };
}

/**
 * Check if there's a significant change in attendance data
 * @param previous Previous attendance state
 * @param current Current attendance state
 * @param threshold Minimum percentage change to consider significant (default: 0.1%)
 * @returns true if change is significant
 */
export function hasSignificantAttendanceChange(
  previous: { conducted: number; absent: number; percent: number },
  current: { conducted: number; absent: number; percent: number },
  threshold: number = 0.1
): boolean {
  return (
    previous.conducted !== current.conducted ||
    previous.absent !== current.absent ||
    Math.abs(previous.percent - current.percent) >= threshold
  );
}

/**
 * Validate attendance data for consistency
 * @param data Attendance data to validate
 * @returns Validation result with issues array
 */
export function validateAttendanceData(data: {
  conducted: number;
  absent: number;
  percent: number;
}): { isValid: boolean; issues: string[] } {
  const issues: string[] = [];
  
  if (data.conducted < 0) {
    issues.push('Conducted classes cannot be negative');
  }
  
  if (data.absent < 0) {
    issues.push('Absent classes cannot be negative');
  }
  
  if (data.absent > data.conducted) {
    issues.push('Absent classes cannot exceed conducted classes');
  }
  
  if (data.percent < 0 || data.percent > 100) {
    issues.push('Attendance percentage must be between 0 and 100');
  }
  
  if (data.conducted > 0) {
    const expectedPercent = calculateAttendancePercent(data.conducted, data.absent);
    const percentDiff = Math.abs(data.percent - expectedPercent);
    
    if (percentDiff > 0.1) { // Allow 0.1% tolerance for rounding
      issues.push(`Percentage mismatch: expected ${expectedPercent.toFixed(2)}%, got ${data.percent.toFixed(2)}%`);
    }
  }
  
  return {
    isValid: issues.length === 0,
    issues,
  };
}

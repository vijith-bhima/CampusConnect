import { describe, expect, it } from 'vitest';
import { csvCell, eventState, isStudent, seatsLeft, validateEvent } from '../src/domain';

describe('event rules', () => {
  it('maps the existing attendee role to the student workspace', () => {
    expect(isStudent({ role: 'attendee' })).toBe(true);
    expect(isStudent({ role: 'organizer' })).toBe(false);
  });
  it('handles full, closed, unlimited, and restored seats', () => {
    const event = { status: 'open', capacity: 1 };
    expect(eventState(event, 1)).toBe('Full');
    expect(eventState(event, 0)).toBe('Open');
    expect(seatsLeft(event, 2)).toBe(0);
    expect(eventState({ ...event, status: 'closed' }, 0)).toBe('Closed');
    expect(seatsLeft({ capacity: null }, 900)).toBe(Infinity);
  });
  it('validates integer capacity and protects existing registrations', () => {
    expect(validateEvent({ title: '  Campus meetup  ', capacity: '' })).toEqual({ title: 'Campus meetup', capacity: null });
    for (const capacity of ['1.5', '-1', '0', 'Infinity', '2147483648']) expect(() => validateEvent({ title: 'Meeting', capacity })).toThrow();
    expect(() => validateEvent({ title: 'Meeting', capacity: 2 }, 3)).toThrow(/existing registrations/);
    expect(() => validateEvent({ title: ' ', capacity: 3 })).toThrow(/title/);
  });
  it('escapes CSV and neutralizes spreadsheet formulas', () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell('=1+1')).toBe('"\'=1+1"');
  });
});

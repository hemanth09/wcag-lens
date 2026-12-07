import { formatTarget, isNestedTarget, topLevelSelector } from './config';

describe('topLevelSelector', () => {
  it('uses the frame or shadow host for nested targets', () => {
    expect(topLevelSelector(['iframe >>> img'])).toBe('iframe');
    expect(topLevelSelector(['#email'])).toBe('#email');
    expect(topLevelSelector([])).toBeUndefined();
  });
});

describe('isNestedTarget and formatTarget', () => {
  it('spots elements inside frames and shadow DOM', () => {
    expect(isNestedTarget(['#email'])).toBe(false);
    expect(isNestedTarget(['iframe', '#email'])).toBe(true);
    expect(isNestedTarget(['my-widget >>> button'])).toBe(true);
  });

  it('never joins frame parts with a plain space', () => {
    expect(formatTarget(['iframe', '#email'])).toBe('iframe >>> #email');
  });
});

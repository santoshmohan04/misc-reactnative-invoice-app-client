import {
  canLoadNextInvoicePage,
  ensureSelectedOption,
  mergeUniqueById,
  updatePageRecords,
} from '../../../src/utils/list.utils';

describe('list utilities', () => {
  describe('mergeUniqueById', () => {
    it('appends new records and replaces matching _id records in place', () => {
      const existing = [
        { _id: '1', name: 'Old One' },
        { _id: '2', name: 'Two' },
      ];
      const incoming = [
        { _id: '2', name: 'Updated Two' },
        { _id: '3', name: 'Three' },
      ];
      expect(mergeUniqueById(existing, incoming)).toEqual([
        { _id: '1', name: 'Old One' },
        { _id: '2', name: 'Updated Two' },
        { _id: '3', name: 'Three' },
      ]);
    });

    it('supports records identified by id and appends records with no id', () => {
      const merged = mergeUniqueById(
        [{ id: 'a', label: 'A' }],
        [{ id: 'a', label: 'A2' }, { label: 'No ID' }],
      );
      expect(merged).toEqual([{ id: 'a', label: 'A2' }, { label: 'No ID' }]);
    });
  });

  describe('ensureSelectedOption', () => {
    const options = [{ value: '1', label: 'One' }];

    it('prepends selected option when absent from current options', () => {
      const selected = { value: '2', label: 'Two' };
      expect(ensureSelectedOption(options, selected)).toEqual([selected, ...options]);
    });

    it('returns original array when selected is null or already present', () => {
      expect(ensureSelectedOption(options, null)).toBe(options);
      expect(ensureSelectedOption(options, { value: '1', label: 'One' })).toBe(options);
    });
  });

  describe('canLoadNextInvoicePage', () => {
    it('returns true only when hasNextPage is true and within safe bounds', () => {
      expect(canLoadNextInvoicePage(1, 25, true)).toBe(true);
      expect(canLoadNextInvoicePage(1, 25, false)).toBe(false);
      expect(canLoadNextInvoicePage(10000, 1, true)).toBe(false);
      expect(canLoadNextInvoicePage(401, 25, true)).toBe(false);
    });
  });

  describe('updatePageRecords', () => {
    it('resets records when key changes or page is 1', () => {
      const current = { key: 'old', items: [{ _id: '1', name: 'Old' }] };
      expect(updatePageRecords(current, 'new', 1, [{ _id: '2', name: 'New' }])).toEqual({
        key: 'new',
        items: [{ _id: '2', name: 'New' }],
      });
    });

    it('merges incoming page records when key matches and page > 1', () => {
      const current = { key: 'k', items: [{ _id: '1', name: 'First' }] };
      expect(updatePageRecords(current, 'k', 2, [{ _id: '2', name: 'Second' }])).toEqual({
        key: 'k',
        items: [
          { _id: '1', name: 'First' },
          { _id: '2', name: 'Second' },
        ],
      });
    });
  });
});

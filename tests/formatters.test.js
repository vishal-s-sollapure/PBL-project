import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  maskIndianPhone,
  formatAvailabilityLabel,
  formatRequestStatusLabel
} from '../js/utils/formatters.js';

test('escapeHtml neutralizes HTML special characters', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});

test('maskIndianPhone masks middle digits', () => {
  assert.equal(maskIndianPhone('9876543210'), '98XXXXXX10');
  assert.equal(maskIndianPhone('123'), 'Protected');
});

test('formatters return expected labels', () => {
  assert.equal(formatAvailabilityLabel('available'), 'Available');
  assert.equal(formatAvailabilityLabel('temporarily_unavailable'), 'Temporarily Unavailable');
  assert.equal(formatRequestStatusLabel('in_progress'), 'In Progress');
});

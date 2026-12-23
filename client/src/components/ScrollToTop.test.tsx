import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ScrollToTop from './ScrollToTop';

/** A version picked from a list: the list stays, and so does focus on it. */
function VersionPicker() {
  const navigate = useNavigate();
  const [value, setValue] = useState('a');
  return (
    <select
      aria-label="Version"
      value={value}
      onChange={(event) => {
        setValue(event.target.value);
        navigate(`/car/${event.target.value}`);
      }}
    >
      <option value="a">A</option>
      <option value="b">B</option>
    </select>
  );
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ScrollToTop />
      <main id="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Link to="/next">Next page</Link>} />
          <Route path="/next" element={<h1>Next</h1>} />
          <Route path="/car/:id" element={<VersionPicker />} />
        </Routes>
      </main>
    </MemoryRouter>,
  );
}

describe('ScrollToTop focus', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  it('leaves focus alone on arriving at the site', () => {
    renderAt('/');
    expect(document.activeElement).toBe(document.body);
  });

  // The link goes with its page: the next Tab used to start where it had
  // been, and a screen reader said nothing of the new page.
  it('starts at the new page’s content once the link followed is gone', async () => {
    renderAt('/');
    const link = screen.getByRole('link', { name: 'Next page' });
    link.focus();
    fireEvent.click(link);
    await screen.findByRole('heading', { name: 'Next' });
    expect(document.activeElement).toBe(document.getElementById('main-content'));
  });

  it('keeps focus where it stayed, on a version picked from a list', async () => {
    renderAt('/car/a');
    const picker = screen.getByRole('combobox', { name: 'Version' });
    picker.focus();
    fireEvent.change(picker, { target: { value: 'b' } });
    expect(await screen.findByDisplayValue('B')).toBe(picker);
    expect(document.activeElement).toBe(picker);
  });
});

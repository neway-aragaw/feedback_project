import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import FeedbackForm from '../components/FeedbackForm';
import FeedbackList from '../components/FeedbackList';
import ViewPage from '../pages/ViewPage';
import StarRating from '../components/StarRating';
import App from '../App';

function mockFetch(handler) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts) => {
    const { status = 200, body } = handler(String(url), opts);
    return { ok: status < 400, status, json: async () => body };
  });
}

describe('FeedbackList', () => {
  it('shows an empty message', () => {
    render(<FeedbackList feedbacks={[]} />);
    expect(screen.getByText(/no feedback yet/i)).toBeInTheDocument();
  });

  it('lists items', () => {
    render(<FeedbackList feedbacks={[{ id: '1', name: 'Abebe', category: 'Bug', rating: 3, message: 'Broken button' }]} />);
    expect(screen.getByText('Abebe')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '3 out of 5 stars' })).toBeInTheDocument();
  });
});

describe('StarRating', () => {
  it('reports the chosen star', async () => {
    const onChange = vi.fn();
    render(<StarRating rating={0} onRatingChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });
});

describe('ViewPage', () => {
  it('loads feedback and the summary from the API', async () => {
    mockFetch((url) =>
      url.endsWith('/stats')
        ? { body: { total: 1, averageRating: 5, byCategory: { Compliment: 1 } } }
        : { body: [{ id: 'a', name: 'Hana', category: 'Compliment', rating: 5, message: 'Love it' }] },
    );
    render(<ViewPage />);
    expect(await screen.findByText('Hana')).toBeInTheDocument();
    expect(screen.getByText('5★')).toBeInTheDocument();
  });

  it('shows an error when the API is down', async () => {
    mockFetch(() => ({ status: 503, body: { error: 'down' } }));
    render(<ViewPage />);
    expect(await screen.findByText(/could not load feedback/i)).toBeInTheDocument();
  });
});

describe('FeedbackForm', () => {
  async function fill() {
    await userEvent.type(screen.getByLabelText('Name'), 'Dawit');
    await userEvent.type(screen.getByLabelText(/email/i), 'dawit@example.com');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'Suggestion');
    await userEvent.click(screen.getByRole('radio', { name: '5 stars' }));
    await userEvent.type(screen.getByLabelText('Your feedback'), 'Add dark mode');
  }

  it('submits to /api/feedback and confirms', async () => {
    const fetchSpy = mockFetch(() => ({ status: 201, body: { success: true, id: 'x' } }));
    render(<FeedbackForm />, { wrapper: MemoryRouter });
    await fill();
    await userEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
    const [url, opts] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/feedback');
    expect(JSON.parse(opts.body)).toMatchObject({ name: 'Dawit', rating: 5, category: 'Suggestion' });
  });

  it('shows the field errors the API returns', async () => {
    mockFetch(() => ({ status: 400, body: { success: false, errors: { email: 'Email is not valid' } } }));
    render(<FeedbackForm />, { wrapper: MemoryRouter });
    await fill();
    await userEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    expect(await screen.findByText('Email is not valid')).toBeInTheDocument();
  });

  it('asks for a rating before sending', async () => {
    const fetchSpy = mockFetch(() => ({ body: {} }));
    render(<FeedbackForm />, { wrapper: MemoryRouter });
    await userEvent.click(screen.getByRole('button', { name: /submit feedback/i }));
    await waitFor(() => expect(screen.getByText('Please choose a rating')).toBeInTheDocument());
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('App routing', () => {
  it('renders the header, nav and the submit page at /', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Feedback Collector' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View feedback' })).toBeInTheDocument();
    expect(screen.getByText(/we value your thoughts$/i)).toBeInTheDocument();
    expect(screen.getByText(/version/i)).toBeInTheDocument();
  });

  it('shows a not-found message for unknown paths', () => {
    window.history.pushState({}, '', '/nope');
    render(<App />);
    expect(screen.getByText('Page not found.')).toBeInTheDocument();
  });
});

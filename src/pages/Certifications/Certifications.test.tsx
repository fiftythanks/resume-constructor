import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';

import Certifications from './Certifications';

import type { CertificationsProps } from './Certifications';

function getProps(
  overrides?: Partial<CertificationsProps>,
): CertificationsProps {
  return {
    ref: { current: null },
    data: {
      certificates: '',
      interests: '',
      skills: '',
    },
    functions: {
      updateCertifications(
        _field: 'certificates' | 'interests' | 'skills',
        _value: string,
      ) {},
    },

    ...overrides,
  };
}

describe('Certifications', () => {
  it('should render as a tabpanel with an accessible name derived from an element with an ID "certifications"', () => {
    render(<div aria-label="Certifications" id="certifications" />);
    render(<Certifications {...getProps()} />);

    const certifications = screen.getByRole('tabpanel', {
      name: 'Certifications',
    });

    expect(certifications).toBeInTheDocument();
  });

  describe.each([
    { state: 'empty', value: '' },
    { state: 'populated', value: 'Existing entry' },
  ])('$state certification fields', ({ value }) => {
    it.each([
      ['Certificates', 'certificates'],
      ['Skills', 'skills'],
      ['Interests', 'interests'],
    ] as const)('should send %s to the correct field', async (name, field) => {
      const updateCertifications =
        vi.fn<CertificationsProps['functions']['updateCertifications']>();
      const props = getProps({ functions: { updateCertifications } });
      render(
        <Certifications {...props} data={{ ...props.data, [field]: value }} />,
      );

      await userEvent.setup().type(screen.getByRole('textbox', { name }), 's');

      expect(updateCertifications).toHaveBeenCalledExactlyOnceWith(
        field,
        `${value}s`,
      );
    });
  });

  describe('Certificates', () => {
    it('should render a text area for Certificates', () => {
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...getProps()} />);

      const textArea = screen.getByRole('textbox', { name: 'Certificates' });

      expect(textArea).toBeInTheDocument();
    });

    it('should have the correct value for Certificates from `data`', () => {
      const props = getProps();
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...props} />);

      const textArea: HTMLTextAreaElement = screen.getByRole('textbox', {
        name: 'Certificates',
      });

      expect(textArea.value).toBe(props.data.certificates);
    });

    it('should have a placeholder "List any relevant certifications, e.g., AWS Certified Cloud Practitioner, Google IT Support Professional Certificate." for Certificates', () => {
      const props = getProps();
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...props} />);

      const textArea: HTMLTextAreaElement = screen.getByRole('textbox', {
        name: 'Certificates',
      });

      expect(textArea.placeholder).toBe(
        'List any relevant certifications, e.g., AWS Certified Cloud Practitioner, Google IT Support Professional Certificate.',
      );
    });
  });

  describe('Skills', () => {
    it('should render a text area for Skills', () => {
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...getProps()} />);

      const textArea = screen.getByRole('textbox', { name: 'Skills' });

      expect(textArea).toBeInTheDocument();
    });

    it('should have the correct value for Skills from `data`', () => {
      const props = getProps();
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...props} />);

      const textArea: HTMLTextAreaElement = screen.getByRole('textbox', {
        name: 'Skills',
      });

      expect(textArea.value).toBe(props.data.skills);
    });

    it('should have a placeholder "Highlight key skills not covered elsewhere, e.g., Strategic Planning, Problem Solving, Leadership, Teamwork." for Skills', () => {
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...getProps()} />);

      const textArea: HTMLTextAreaElement = screen.getByRole('textbox', {
        name: 'Skills',
      });

      expect(textArea.placeholder).toBe(
        'Highlight key skills not covered elsewhere, e.g., Strategic Planning, Problem Solving, Leadership, Teamwork.',
      );
    });
  });

  describe('Interests', () => {
    it('should render a text area for Interests', () => {
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...getProps()} />);

      const textArea = screen.getByRole('textbox', { name: 'Interests' });

      expect(textArea).toBeInTheDocument();
    });

    it('should have the correct value for Interests from `data`', () => {
      const props = getProps();
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...props} />);

      const textArea: HTMLTextAreaElement = screen.getByRole('textbox', {
        name: 'Interests',
      });

      expect(textArea.value).toBe(props.data.interests);
    });

    it('should have a placeholder "Mention relevant interests that showcase personality or relate to the field, e.g., Open Source Contributions, Tech Meetups, Hiking." for Interests', () => {
      render(<div aria-label="Certifications" id="certifications" />);
      render(<Certifications {...getProps()} />);

      const textArea: HTMLTextAreaElement = screen.getByRole('textbox', {
        name: 'Interests',
      });

      expect(textArea.placeholder).toBe(
        'Mention relevant interests that showcase personality or relate to the field, e.g., Open Source Contributions, Tech Meetups, Hiking.',
      );
    });
  });

  it('should pass the section element to `ref.current`', () => {
    // Arrange
    const ref = { current: null };
    const props = getProps({ ref });

    render(<div aria-label="Certifications" id="certifications" />);
    render(<Certifications {...props} />);

    const certifications = screen.getByRole('tabpanel');

    // Assert
    expect(ref.current).toBe(certifications);
  });
});

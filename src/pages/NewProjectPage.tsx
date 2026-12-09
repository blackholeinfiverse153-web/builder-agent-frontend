import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useProjects } from '../hooks/useProjects';
import { Button } from '../components/common/Button';
import { FIELD_CLASS, FIELD_HINT_CLASS, FIELD_LABEL_CLASS } from '../components/common/fieldStyles';
import { SupportedLanguage, SupportedFramework } from '../types';

export const NewProjectPage: React.FC = () => {
  const navigate = useNavigate();
  const { addProject } = useProjects();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('python');
  const [framework, setFramework] = useState<SupportedFramework>('fastapi');
  const [errors, setErrors] = useState<{ name?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const validate = () => {
    const errs: { name?: string } = {};
    if (!name.trim()) {
      errs.name = 'Enter a project name.';
    } else if (name.length < 3) {
      errs.name = 'Use at least 3 characters.';
    } else if (!/^[a-zA-Z0-9-_]+$/.test(name)) {
      errs.name = 'Use only letters, numbers, hyphens and underscores, for example ai-data-pipeline.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setApiError(null);

    try {
      await addProject({
        name: name.trim(),
        description: description.trim(),
        language,
        framework,
      });
      navigate('/workspace');
    } catch (err: any) {
      setApiError(err.message || 'The server did not confirm the new project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/projects" className="text-sm font-medium text-brand-300 hover:underline">
        All projects
      </Link>

      <header className="space-y-1.5">
        <h2 className="text-xl font-semibold text-white">Create a project</h2>
        <p className="max-w-prose text-base text-surface-300">
          Creates a project with starter files. You can open it in Builder Workspace, or link it to a task as its
          delivery project.
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-lg border border-surface-800 bg-surface-900 p-5 sm:p-7">
        {apiError && (
          <p role="alert" className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
            The project was not created: {apiError}
          </p>
        )}

        <div>
          <label htmlFor="project-name" className={FIELD_LABEL_CLASS}>
            Project name (required)
          </label>
          <input
            id="project-name"
            type="text"
            required
            placeholder="ai-data-pipeline"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'project-name-error project-name-hint' : 'project-name-hint'}
            className={`${FIELD_CLASS} mt-1.5 py-2 ${errors.name ? 'border-rose-500' : ''}`}
          />
          <p id="project-name-hint" className={`mt-1.5 ${FIELD_HINT_CLASS}`}>
            Letters, numbers, hyphens and underscores; at least 3 characters.
          </p>
          {errors.name && (
            <p id="project-name-error" className="mt-1 text-sm text-rose-300">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="project-description" className={FIELD_LABEL_CLASS}>
            Description (optional)
          </label>
          <textarea
            id="project-description"
            rows={3}
            placeholder="What the application does, its main endpoints or who uses it"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${FIELD_CLASS} mt-1.5 resize-y py-2`}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="project-language" className={FIELD_LABEL_CLASS}>
              Language
            </label>
            <select
              id="project-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className={`${FIELD_CLASS} mt-1.5 py-2`}
            >
              <option value="python">Python</option>
              <option value="typescript">TypeScript</option>
              <option value="javascript">JavaScript</option>
              <option value="go">Go</option>
              <option value="rust">Rust</option>
            </select>
          </div>

          <div>
            <label htmlFor="project-framework" className={FIELD_LABEL_CLASS}>
              Framework
            </label>
            <select
              id="project-framework"
              value={framework}
              onChange={(e) => setFramework(e.target.value as SupportedFramework)}
              className={`${FIELD_CLASS} mt-1.5 py-2`}
            >
              <option value="fastapi">FastAPI</option>
              <option value="react">React</option>
              <option value="express">Express</option>
              <option value="node">Node.js</option>
              <option value="vanilla">Vanilla</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-surface-800 pt-5">
          <Button type="button" variant="outline" onClick={() => navigate('/projects')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {submitting ? 'Creating project…' : 'Create project'}
          </Button>
        </div>
      </form>
    </div>
  );
};

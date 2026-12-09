import React, { useEffect, useRef, useState } from 'react';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { oneDark } from '@codemirror/theme-one-dark';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { useTheme } from '../../context/ThemeContext';

interface CodeMirrorEditorProps {
  value: string;
  onChange?: (val: string) => void;
  language?: string;
  readOnly?: boolean;
  onSave?: () => void;
  className?: string;
}

/**
 * The theme-dependent editor extensions: One Dark plus the gutter colours. The editor holds them in
 * a Compartment and swaps them with `compartment.reconfigure(...)` when the app theme changes, so
 * the same view keeps its document, selection and undo history.
 */
export function editorTheme(light: boolean): Extension {
  return [
    ...(light ? [] : [oneDark]),
    EditorView.theme({
      '.cm-gutters': light
        ? { backgroundColor: '#f6f8fa', color: '#8c959f', borderRight: '1px solid #d0d7de' }
        : { backgroundColor: '#090d16', color: '#475569', borderRight: '1px solid #1e293b' },
    }),
  ];
}

/** The transaction spec that switches an existing editor to the given theme in place. */
export const themeSwitch = (compartment: Compartment, light: boolean) => ({
  effects: compartment.reconfigure(editorTheme(light)),
});

export const CodeMirrorEditor: React.FC<CodeMirrorEditorProps> = ({
  value,
  onChange,
  language = 'python',
  readOnly = false,
  onSave,
  className = '',
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const { theme } = useTheme();
  const light = theme === 'light';
  // One compartment per editor instance holds the theme, so a theme change never rebuilds the view.
  const [themeCompartment] = useState(() => new Compartment());
  const appliedLight = useRef(light);

  // Helper to determine language extension
  const getLanguageExtension = (lang: string) => {
    switch (lang.toLowerCase()) {
      case 'js':
      case 'javascript':
      case 'ts':
      case 'typescript':
      case 'json':
        return javascript({ typescript: true });
      case 'py':
      case 'python':
        return python();
      case 'html':
        return html();
      case 'css':
        return css();
      default:
        return python();
    }
  };

  useEffect(() => {
    if (!editorRef.current) return;

    // Custom save keybinding
    const saveKeymap = keymap.of([
      {
        key: 'Mod-s',
        run: () => {
          if (onSave) onSave();
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        saveKeymap,
        getLanguageExtension(language),
        // Uses the theme current at (re)creation; later theme changes go through the compartment.
        themeCompartment.of(editorTheme(light)),
        EditorView.editable.of(!readOnly),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChange) {
            onChange(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': {
            height: '100%',
            fontSize: '13px',
            fontFamily: '"JetBrains Mono", "Cascadia Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          },
          '.cm-scroller': {
            overflow: 'auto',
          },
          '&.cm-focused .cm-cursor': {
            borderLeftColor: '#6366f1',
          },
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: editorRef.current,
    });

    viewRef.current = view;
    appliedLight.current = light;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The theme is deliberately not a dependency: rebuilding would drop undo history and selection.
  }, [language, readOnly]);

  // Switch the theme of the existing view in place.
  useEffect(() => {
    const view = viewRef.current;
    if (!view || appliedLight.current === light) return;
    view.dispatch(themeSwitch(themeCompartment, light));
    appliedLight.current = light;
  }, [light, themeCompartment]);

  // Sync external document changes
  useEffect(() => {
    if (viewRef.current) {
      const currentValue = viewRef.current.state.doc.toString();
      if (value !== currentValue) {
        viewRef.current.dispatch({
          changes: { from: 0, to: currentValue.length, insert: value },
        });
      }
    }
  }, [value]);

  return (
    <div
      ref={editorRef}
      className={`h-full w-full overflow-hidden bg-surface-950 font-mono rounded-lg border border-surface-800 ${className}`}
    />
  );
};

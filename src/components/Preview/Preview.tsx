import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Font, PDFDownloadLink, usePDF } from '@react-pdf/renderer';

import useDebouncedWindowSize from '@/hooks/useDebouncedWindowSize';

import Button from '@/components/Button';
import Popup from '@/components/Popup';

import getResumePdfFileName from './getResumePdfFileName';
import PreviewPage from './PreviewPage';
import ResumeDocument from './ResumeDocument';

import closeSrc from '@/assets/icons/cross.svg';

import type { ResumeData, SectionId } from '@/types/resumeData';
import type { ReadonlyDeep } from 'type-fest';

import './Preview.scss';

/**
 * Aspect ratio defined in `@react-pdf/renderer` for standard A4 page size.
 * https://github.com/diegomura/react-pdf/blob/ee5c96b80326ba4441b71be4c7a85ba9f61d4174/packages/layout/src/page/getSize.ts
 */
const A4_ASPECT_RATIO = 595.28 / 841.89;

export interface PreviewProps {
  activeSectionIds: SectionId[];
  data: ResumeData;
  id?: string;
  isShown: boolean;
  onClose: () => void;
}

/**
 * A resume preview dialog that renders the PDF document on an HTML canvas
 * with an interactive invisible text layer overlay for text selection and copying.
 */
export default function Preview({
  activeSectionIds,
  data,
  id,
  isShown,
  onClose,
}: ReadonlyDeep<PreviewProps>) {
  const [instance, updateInstance] = usePDF();
  const [canvasSize, setCanvasSize] = useState({ height: 0, width: 0 });
  const [numPages, setNumPages] = useState(0);
  const popupRef = useRef<HTMLDialogElement | null>(null);
  const { innerWidth: viewportWidth } = useDebouncedWindowSize();

  // 1-based page indices matching PDF.js page conventions.
  const [openedPageIndex, setOpenedPageIndex] = useState(1);

  /**
   * If fonts are not loaded manually prior to rendering the document,
   * initial document generation will fall back to unstyled glyphs.
   */
  const [areFontsLoaded, setAreFontsLoaded] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    const normal = Font.load({
      fontFamily: 'EBGaramond',
      fontStyle: 'normal',
      fontWeight: 'normal',
    });
    const normalBold = Font.load({
      fontFamily: 'EBGaramond',
      fontStyle: 'normal',
      fontWeight: 'bold',
    });
    const italic = Font.load({
      fontFamily: 'EBGaramond',
      fontStyle: 'italic',
      fontWeight: 'normal',
    });

    Promise.all([normal, normalBold, italic])
      .then(() => {
        if (!isCancelled) {
          setAreFontsLoaded(true);
        }
      })
      .catch((e: unknown) => {
        console.error(e);

        if (!isCancelled) {
          // Setting to true so we still get a PDF, at least with fallback fonts.
          setAreFontsLoaded(true);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  // Keep the document stable even when this component is not compiled.
  const document = useMemo(() => {
    if (!areFontsLoaded) {
      return;
    }

    return <ResumeDocument activeSectionIds={activeSectionIds} data={data} />;
  }, [activeSectionIds, areFontsLoaded, data]);

  useEffect(() => {
    if (document !== undefined) {
      // Synchronises the external React-PDF worker compiler with updated document contents.
      updateInstance(document);
    }
  }, [document, updateInstance]);

  /**
   * Calculates the size of the canvas to preserve the A4 paper aspect ratio
   * in portrait mode as the viewport is resized.
   */
  useLayoutEffect(() => {
    if (!isShown || popupRef.current === null) {
      return;
    }

    const paddingInline =
      parseFloat(getComputedStyle(popupRef.current).paddingInline) || 0;

    const width = viewportWidth - 2 * paddingInline;

    setCanvasSize({ height: width / A4_ASPECT_RATIO, width });
  }, [isShown, viewportWidth]);

  const fileName = getResumePdfFileName(data.personal.fullName);

  // A destructured default makes React Compiler 1.0.0 skip this with Babel 8.
  const dialogId = id === undefined ? 'resume-preview-dialog' : id;

  return (
    <Popup
      block="Preview"
      externalRef={popupRef}
      id={dialogId}
      isShown={isShown}
      title="Preview"
      onClose={onClose}
    >
      <button
        aria-label="Close Popup"
        className="Preview-CloseBtn"
        type="button"
        onClick={onClose}
      >
        <img
          alt="Close Popup"
          draggable={false}
          height="32px"
          src={closeSrc}
          width="32px"
        />
      </button>
      {document === undefined ||
      !areFontsLoaded ||
      instance.url === null ? null : (
        <>
          <div className="Preview-ActionBtns">
            {openedPageIndex > 1 && (
              <Button
                className="Preview-ActionBtn"
                onClick={() =>
                  setOpenedPageIndex((prev) => Math.max(1, prev - 1))
                }
              >
                Previous Page
              </Button>
            )}
            <PDFDownloadLink document={document} fileName={fileName}>
              {({ error, loading }) => {
                if (loading) return null;

                if (error !== null) {
                  console.error(error);
                  return null;
                }

                return (
                  <Button
                    modifiers={['Button_size_smallest', 'Button_width_medium']}
                  >
                    Download
                  </Button>
                );
              }}
            </PDFDownloadLink>
            {numPages > openedPageIndex && (
              <Button
                className="Preview-ActionBtn"
                onClick={() =>
                  setOpenedPageIndex((prev) => Math.min(numPages, prev + 1))
                }
              >
                Next Page
              </Button>
            )}
          </div>
          <div className="Preview-CanvasContainer">
            {instance.loading && (
              <p className="Preview-PdfTextAlt">Loading...</p>
            )}
            {instance.error !== null && (
              <p className="Preview-PdfTextAlt">
                Something went wrong. Try reloading the page.
              </p>
            )}
            <div
              className="Preview-PageWrapper"
              style={{
                height: canvasSize.height,
                position: 'relative',
                width: canvasSize.width,
              }}
            >
              <PreviewPage
                blob={instance.blob}
                displayWidth={canvasSize.width}
                pageNumber={openedPageIndex}
                onPageCount={setNumPages}
              />
            </div>
          </div>
          <div className="Preview-ActionBtns">
            {openedPageIndex > 1 && (
              <Button
                className="Preview-ActionBtn"
                onClick={() =>
                  setOpenedPageIndex((prev) => Math.max(1, prev - 1))
                }
              >
                Previous Page
              </Button>
            )}
            <PDFDownloadLink document={document} fileName={fileName}>
              {({ error, loading }) => {
                if (loading) return null;

                if (error !== null) {
                  console.error(error);
                  return null;
                }

                return (
                  <Button
                    modifiers={['Button_size_smallest', 'Button_width_medium']}
                  >
                    Download
                  </Button>
                );
              }}
            </PDFDownloadLink>
            {numPages > openedPageIndex && (
              <Button
                className="Preview-ActionBtn"
                onClick={() =>
                  setOpenedPageIndex((prev) => Math.min(numPages, prev + 1))
                }
              >
                Next Page
              </Button>
            )}
          </div>
        </>
      )}
    </Popup>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';

function getSpeechRecognitionApi() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function getFriendlySpeechError(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied or blocked by your browser.';
    case 'audio-capture':
      return 'No microphone was found or audio capture failed.';
    case 'no-speech':
      return 'No speech was detected. Please try speaking again.';
    case 'network':
      return 'A network error occurred with the browser speech recognition service.';
    case 'aborted':
      return 'Speech recognition was stopped.';
    default:
      return 'Speech recognition encountered an unexpected error.';
  }
}

export function useSpeechRecognition({
  language = 'en-IN',
  getApi = getSpeechRecognitionApi,
} = {}) {
  const SpeechRecognitionApi = getApi();
  const isSupported = Boolean(SpeechRecognitionApi);

  const [isListening, setIsListening] = useState(false);
  const [activeField, setActiveField] = useState(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const recognitionRef = useRef(null);
  const activeFieldRef = useRef(null);
  const sessionIdRef = useRef(0);
  const onFinalChunkRef = useRef(null);

  const teardownSession = useCallback((shouldAbort = true) => {
    const current = recognitionRef.current;
    recognitionRef.current = null;
    activeFieldRef.current = null;
    onFinalChunkRef.current = null;

    if (current) {
      try {
        current.onstart = null;
        current.onresult = null;
        current.onerror = null;
        current.onend = null;
        if (shouldAbort && typeof current.abort === 'function') {
          current.abort();
        } else if (typeof current.stop === 'function') {
          current.stop();
        }
      } catch {
        // Ignore cleanup errors
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    sessionIdRef.current += 1;
    teardownSession(false);
    setIsListening(false);
    setActiveField(null);
    setInterimTranscript('');
  }, [teardownSession]);

  const clearError = useCallback(() => {
    setErrorMessage('');
  }, []);

  // Stop any active recognition session when language changes
  useEffect(() => {
    if (recognitionRef.current) {
      stopListening();
    }
  }, [language, stopListening]);

  // Abort recognition safely on component unmount
  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      teardownSession(true);
    };
  }, [teardownSession]);

  const startListening = useCallback(
    (fieldKey, onFinalChunk) => {
      if (!SpeechRecognitionApi) {
        setErrorMessage('Speech recognition is not supported in this browser.');
        return;
      }

      if (!fieldKey || typeof onFinalChunk !== 'function') {
        return;
      }

      // Stop/abort any previous session before starting a new one
      const nextSessionId = sessionIdRef.current + 1;
      sessionIdRef.current = nextSessionId;
      teardownSession(true);

      setErrorMessage('');
      setInterimTranscript('');

      const recognition = new SpeechRecognitionApi();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;

      activeFieldRef.current = fieldKey;
      onFinalChunkRef.current = onFinalChunk;
      recognitionRef.current = recognition;

      setActiveField(fieldKey);
      setIsListening(true);

      recognition.onstart = () => {
        if (sessionIdRef.current !== nextSessionId) return;
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (
          sessionIdRef.current !== nextSessionId ||
          activeFieldRef.current !== fieldKey
        ) {
          return;
        }

        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const piece = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += piece;
          } else {
            interimChunk += piece;
          }
        }

        if (finalChunk.trim() && onFinalChunkRef.current) {
          onFinalChunkRef.current(finalChunk.trim());
        }

        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        if (sessionIdRef.current !== nextSessionId) return;

        const code = event?.error || 'unknown';
        if (code !== 'aborted') {
          setErrorMessage(getFriendlySpeechError(code));
        }

        teardownSession(false);
        setIsListening(false);
        setActiveField(null);
        setInterimTranscript('');
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== nextSessionId) return;

        teardownSession(false);
        setIsListening(false);
        setActiveField(null);
        setInterimTranscript('');
      };

      try {
        recognition.start();
      } catch {
        if (sessionIdRef.current === nextSessionId) {
          teardownSession(false);
          setIsListening(false);
          setActiveField(null);
          setInterimTranscript('');
          setErrorMessage('Unable to start speech recognition.');
        }
      }
    },
    [SpeechRecognitionApi, language, teardownSession]
  );

  return {
    isSupported,
    isListening,
    activeField,
    interimTranscript,
    errorMessage,
    startListening,
    stopListening,
    clearError,
  };
}

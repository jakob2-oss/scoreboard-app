// Die Beispiel-Welt entsteht auf Deutsch (Spielnamen, Vorlagen); muss vor allen anderen Modulen laufen
Object.defineProperty(globalThis, 'navigator', { value: { language: 'de-DE', languages: ['de-DE'] }, configurable: true });

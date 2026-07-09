'use client';

import { useState } from 'react';
import { Mail, Loader } from 'lucide-react';

export function SendRemindersButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const sendReminders = async () => {
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch('/api/reminders/send-email', {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send reminders');
      }

      setMessage({
        type: 'success',
        text: `✓ Sent ${data.details?.length || 0} reminder emails`
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: `✗ ${error instanceof Error ? error.message : 'Error sending reminders'}`
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={sendReminders}
        disabled={isLoading}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-blue-600 disabled:opacity-50 border border-gray-200 rounded-lg px-3 py-2 transition-colors"
      >
        {isLoading ? (
          <Loader className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Mail className="w-3.5 h-3.5" />
        )}
        {isLoading ? 'Sending...' : 'Send Reminders'}
      </button>
      {message && (
        <span className={`text-xs font-semibold ${message.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
          {message.text}
        </span>
      )}
    </div>
  );
}

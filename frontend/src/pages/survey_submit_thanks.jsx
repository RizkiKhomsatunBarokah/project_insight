import { Link } from 'react-router-dom';

const ThankYouPage = () => {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-indigo-50 to-blue-50">
      <div className="bg-white p-10 rounded-2xl shadow-lg text-center max-w-lg">
        <h1 className="text-3xl font-bold text-indigo-700 mb-4">
          🎉 Terima Kasih!
        </h1>
        <p className="text-gray-600 mb-6">
          Jawaban Anda telah berhasil disimpan. Kami sangat menghargai partisipasi Anda.
        </p>
      </div>
    </div>
  );
};

export default ThankYouPage;

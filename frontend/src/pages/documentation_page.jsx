import { useState } from 'react';
import { ExternalLink, Book, FileText, Code, Zap } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';

const Documentation = () => {
  const [selectedDoc, setSelectedDoc] = useState(null);

  const documentationOptions = [
    {
      id: 'swagger',
      title: 'Swagger UI',
      description: 'Interface interaktif untuk mencoba API secara langsung dengan fitur "Try it out"',
      icon: <Zap className="w-12 h-12" />,
      url: 'http://localhost:8000/api/docs/',
      color: 'from-[#A887FF] to-[#A887FF]',
      features: [
        'Interface interaktif untuk testing',
        'Execute API calls langsung dari browser',
        'Melihat request & response secara real-time',
        'Authentication testing built-in'
      ]
    },
    {
      id: 'redoc',
      title: 'ReDoc',
      description: 'Dokumentasi API yang bersih dan mudah dibaca dengan navigasi yang intuitif',
      icon: <Book className="w-12 h-12" />,
      url: 'http://localhost:8000/api/redoc/',
      color: 'from-blue-500 to-indigo-600',
      features: [
        'Tampilan dokumentasi yang clean',
        'Navigasi sidebar yang mudah',
        'Code samples di berbagai bahasa',
        'Responsive dan mobile-friendly'
      ]
    }
  ];

  const quickLinks = [
    {
      title: 'Authentication',
      description: 'Login, Register, JWT Token Management',
      endpoint: '/api/auth/',
      icon: <Code className="w-5 h-5" />
    },
    {
      title: 'Surveys',
      description: 'CRUD operations untuk survey',
      endpoint: '/api/surveys/',
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Respondents',
      description: 'Manajemen data responden',
      endpoint: '/api/respondents/',
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Responses',
      description: 'Data jawaban survey & analytics',
      endpoint: '/api/responses/',
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Distributions',
      description: 'Distribusi survey ke responden',
      endpoint: '/api/distributions/',
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Webhooks',
      description: 'Konfigurasi webhook untuk notifikasi',
      endpoint: '/api/webhooks/',
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'API Keys',
      description: 'Generate dan manage API keys',
      endpoint: '/api/apikey/',
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Subscriptions',
      description: 'Manajemen subscription & billing',
      endpoint: '/api/subscription/',
      icon: <FileText className="w-5 h-5" />
    }
  ];

  const handleOpenDoc = (url) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <DashboardLayout>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8 px-4">
        <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-full mb-4">
                <Book className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
                API Documentation
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                Pilih format dokumentasi yang Anda inginkan. Swagger UI untuk testing interaktif atau ReDoc untuk dokumentasi yang mudah dibaca.
            </p>
            </div>

            {/* Documentation Options Cards */}
            <div className="grid md:grid-cols-2 gap-8 mb-12">
            {documentationOptions.map((doc) => (
                <div
                key={doc.id}
                className="bg-white rounded-2xl shadow-xl overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1"
                >
                {/* Card Header with Gradient */}
                <div className={`bg-gradient-to-r ${doc.color} p-6 text-white`}>
                    <div className="flex items-center justify-between mb-4">
                    <div className="opacity-80">
                        {doc.icon}
                    </div>
                    <ExternalLink className="w-6 h-6 opacity-80" />
                    </div>
                    <h2 className="text-2xl font-bold mb-2">{doc.title}</h2>
                    <p className="text-white/90">{doc.description}</p>
                </div>

                {/* Card Body */}
                <div className="p-6">
                    <h3 className="font-semibold text-gray-900 mb-3">Fitur Utama:</h3>
                    <ul className="space-y-2 mb-6">
                    {doc.features.map((feature, index) => (
                        <li key={index} className="flex items-start">
                          
                          <div className="w-5 h-5 flex items-center justify-center bg-green-100 rounded-full mr-2 mt-0.5">
                            <svg
                              className="w-3 h-3 text-green-600"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              viewBox="0 0 24 24"
                            >
                              <path d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                          <span className="text-gray-700">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                    onClick={() => handleOpenDoc(doc.url)}
                    className={`w-full bg-gradient-to-r ${doc.color} text-white font-semibold py-3 px-6 rounded-lg hover:opacity-90 transition-opacity flex items-center justify-center group`}
                    >
                    <span>Buka {doc.title}</span>
                    <ExternalLink className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                    </button>
                </div>
                </div>
            ))}
            </div>

            {/* Quick Links Section */}
            <div className="bg-white rounded-2xl shadow-xl p-8">
            <div className="flex items-center mb-6">
                <Zap className="w-6 h-6 text-indigo-600 mr-2" />
                <h2 className="text-2xl font-bold text-gray-900">
                Quick Links - API Endpoints
                </h2>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                {quickLinks.map((link, index) => (
                <div
                    key={index}
                    className="p-4 border-2 border-gray-200 rounded-lg hover:border-indigo-400 hover:shadow-md transition-all duration-200 cursor-pointer group"
                >
                    <div className="flex items-start mb-2">
                    <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600 mr-3 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        {link.icon}
                    </div>
                    <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 mb-1">
                        {link.title}
                        </h3>
                        <p className="text-sm text-gray-600 mb-2">
                        {link.description}
                        </p>
                        <code className="text-xs bg-gray-100 px-2 py-1 rounded text-indigo-600 font-mono">
                        {link.endpoint}
                        </code>
                    </div>
                    </div>
                </div>
                ))}
            </div>
            </div>

            {/* Additional Info */}
            <div className="mt-8 bg-blue-50 border-l-4 border-blue-500 p-6 rounded-lg">
            <div className="flex items-start">
                <svg
                className="w-6 h-6 text-blue-500 mr-3 flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
                >
                <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                />
                </svg>
                <div>
                <h3 className="font-semibold text-blue-900 mb-2">
                    Informasi Penting
                </h3>
                <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Gunakan API Key atau JWT Token untuk autentikasi</li>
                    <li>• Base URL: <code className="bg-blue-100 px-2 py-0.5 rounded">http://localhost:8000</code></li>
                    <li>• Semua response dalam format JSON</li>
                    <li>• Rate limiting berlaku untuk semua endpoints</li>
                </ul>
                </div>
            </div>
            </div>
        </div>
        </div>
    </DashboardLayout>
  );
};

export default Documentation;
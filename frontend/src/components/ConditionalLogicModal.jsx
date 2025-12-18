import { useState, useEffect } from 'react';
import { questionAPI } from '../services/api';
import Swal from 'sweetalert2';

const ConditionalLogicModal = ({ show, onClose, question, surveyId, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [formData, setFormData] = useState({
    has_condition: question?.has_condition || false,
    condition_question_id: question?.condition_question || '',
    condition_operator: question?.condition_operator || 'equals',
    condition_value: question?.condition_value || '',
  });
  const [selectedQuestion, setSelectedQuestion] = useState(null);

  useEffect(() => {
    if (show && question) {
      fetchAvailableQuestions();
      
      setFormData({
        has_condition: question.has_condition || false,
        condition_question_id: question.condition_question || '',
        condition_operator: question.condition_operator || 'equals',
        condition_value: question.condition_value || '',
      });
    }
  }, [show, question]);

  const fetchAvailableQuestions = async () => {
    try {
      const response = await questionAPI.getConditionalQuestions(surveyId, question.id);
      setAvailableQuestions(response.data);
      
      if (question.condition_question) {
        const selected = response.data.find(q => q.id === question.condition_question);
        setSelectedQuestion(selected);
      }
    } catch (error) {
      console.error('Error fetching conditional questions:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Gagal memuat daftar pertanyaan.',
        icon: 'error',
        confirmButtonText: 'OK'
      });
    }
  };

  const handleQuestionSelect = (e) => {
    const questionId = parseInt(e.target.value);
    const selected = availableQuestions.find(q => q.id === questionId);
    setSelectedQuestion(selected);
    setFormData(prev => ({
      ...prev,
      condition_question_id: questionId,
      condition_value: ''
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const submitData = {
        has_condition: formData.has_condition,
        condition_question_id: formData.condition_question_id || null,
        condition_operator: formData.condition_operator,
        condition_value: formData.condition_value,
      };

      await questionAPI.setCondition(question.id, submitData);

      await Swal.fire({
        title: 'Berhasil!',
        text: formData.has_condition 
          ? 'Conditional logic berhasil diatur.' 
          : 'Conditional logic berhasil dihapus.',
        icon: 'success',
        confirmButtonText: 'OK'
      });

      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error setting condition:', error);
      
      let errorMessage = 'Gagal mengatur conditional logic';
      
      if (error.response?.data) {
        const errorData = error.response.data;
        errorMessage = errorData.detail || errorData.error || errorData.message || errorMessage;
      } else if (error.request) {
        errorMessage = 'Tidak dapat terhubung ke server';
      }

      Swal.fire({
        title: 'Gagal!',
        text: errorMessage,
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: { confirmButton: 'swal-error-btn' }
      });
      
    } finally {
      setLoading(false);
    }
  };

  const renderValueInput = () => {
    if (!selectedQuestion) return null;

    const questionType = selectedQuestion.question_type;

    if (questionType === 'multiple_choice') {
      return (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Pilih Jawaban <span className="text-red-500">*</span>
          </label>
          <select
            value={formData.condition_value}
            onChange={(e) => setFormData(prev => ({ ...prev, condition_value: e.target.value }))}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            required
          >
            <option value="">-- Pilih Jawaban --</option>
            {selectedQuestion.options?.map(opt => (
              <option key={opt.id} value={opt.text}>{opt.text}</option>
            ))}
          </select>
        </div>
      );
    }

    if (questionType === 'checkbox') {
      return (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Pilih Jawaban (bisa lebih dari satu) <span className="text-red-500">*</span>
          </label>
          <div className="space-y-2">
            {selectedQuestion.options?.map(opt => (
              <label key={opt.id} className="flex items-center">
                <input
                  type="checkbox"
                  value={opt.text}
                  checked={Array.isArray(formData.condition_value) && formData.condition_value.includes(opt.text)}
                  onChange={(e) => {
                    const values = Array.isArray(formData.condition_value) ? formData.condition_value : [];
                    const newValues = e.target.checked
                      ? [...values, opt.text]
                      : values.filter(v => v !== opt.text);
                    setFormData(prev => ({ ...prev, condition_value: newValues }));
                  }}
                  className="mr-2"
                />
                {opt.text}
              </label>
            ))}
          </div>
        </div>
      );
    }

    if (questionType === 'short_text' || questionType === 'long_text') {
      return (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nilai Kondisi <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={formData.condition_value}
            onChange={(e) => setFormData(prev => ({ ...prev, condition_value: e.target.value }))}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            placeholder="Masukkan nilai"
            required
          />
        </div>
      );
    }

    if (questionType === 'rating') {
      return (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Rating <span className="text-red-500">*</span>
          </label>
          <select
            value={formData.condition_value}
            onChange={(e) => setFormData(prev => ({ ...prev, condition_value: e.target.value }))}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            required
          >
            <option value="">-- Pilih Rating --</option>
            {[1, 2, 3, 4, 5].map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      );
    }

    return null;
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
        <div
          className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
          onClick={onClose}
        ></div>

        <div className="relative inline-block overflow-hidden text-left align-bottom transition-all transform bg-white rounded-lg shadow-xl sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
          <form onSubmit={handleSubmit}>
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Conditional Logic
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-500"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Atur kondisi untuk menampilkan pertanyaan: <span className="font-medium">{question?.question_text}</span>
              </p>
            </div>

            <div className="px-6 py-4 space-y-6">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="has_condition"
                  checked={formData.has_condition}
                  onChange={(e) => setFormData(prev => ({ ...prev, has_condition: e.target.checked }))}
                  className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <label htmlFor="has_condition" className="ml-2 text-sm font-medium text-gray-900">
                  Aktifkan Conditional Logic
                </label>
              </div>

              {formData.has_condition && (
                <>
                  {availableQuestions.length === 0 ? (
                    <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex">
                        <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <p className="ml-3 text-sm text-yellow-700">
                          Tidak ada pertanyaan sebelumnya yang bisa dijadikan kondisi.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Tampilkan jika pertanyaan <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={formData.condition_question_id}
                          onChange={handleQuestionSelect}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                          required
                        >
                          <option value="">-- Pilih Pertanyaan --</option>
                          {availableQuestions.map(q => (
                            <option key={q.id} value={q.id}>
                              #{q.order}. {q.question_text}
                            </option>
                          ))}
                        </select>
                      </div>

                      {selectedQuestion && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Operator <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={formData.condition_operator}
                            onChange={(e) => setFormData(prev => ({ ...prev, condition_operator: e.target.value }))}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                            required
                          >
                            <option value="equals">Sama dengan</option>
                            <option value="not_equals">Tidak sama dengan</option>
                            {(selectedQuestion.question_type === 'short_text' || selectedQuestion.question_type === 'long_text') && (
                              <option value="contains">Mengandung</option>
                            )}
                          </select>
                        </div>
                      )}

                      {renderValueInput()}
                    </>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading || (formData.has_condition && availableQuestions.length === 0)}
                className="px-6 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Menyimpan...
                  </span>
                ) : (
                  'Simpan'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ConditionalLogicModal;
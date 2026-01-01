
import React, { useState } from 'react';
import { animateMockup, editImageWithAI } from '../services/geminiService';

interface AssetPreviewProps {
  image?: string;
  video?: string;
  description: string;
  onUpdate: (updatedAssets: { image?: string; video?: string }) => void;
}

const AssetPreview: React.FC<AssetPreviewProps> = ({ image, video, description, onUpdate }) => {
  const [isAnimating, setIsAnimating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');

  const handleAnimate = async () => {
    if (!image) return;
    setIsAnimating(true);
    try {
      const videoUrl = await animateMockup(image, description);
      if (videoUrl) onUpdate({ video: videoUrl });
    } catch (e) {
      console.error(e);
    } finally {
      setIsAnimating(false);
    }
  };

  const handleEdit = async () => {
    if (!image || !editPrompt) return;
    setIsEditing(true);
    try {
      const newImage = await editImageWithAI(image, editPrompt);
      if (newImage) onUpdate({ image: newImage });
      setEditPrompt('');
    } catch (e) {
      console.error(e);
    } finally {
      setIsEditing(false);
    }
  };

  if (!image && !video) return null;

  return (
    <div className="mt-6 space-y-4">
      <h4 className="text-sm font-bold text-slate-700">תצוגה מקדימה לקונספט</h4>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {image && (
          <div className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
            <img src={image} alt="Mockup" className="w-full aspect-video object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
              <button
                onClick={handleAnimate}
                disabled={isAnimating}
                className="bg-white text-indigo-600 px-3 py-1.5 rounded-lg text-xs font-bold shadow-lg hover:scale-105 transition-transform"
              >
                {isAnimating ? 'מנפיש...' : 'הנפשה לוידאו'}
              </button>
            </div>
          </div>
        )}
        
        {video && (
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
            <video src={video} controls className="w-full aspect-video object-cover" />
          </div>
        )}
      </div>

      {image && (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">עריכת התמונה עם AI</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              placeholder="למשל: שנה את הרקע לכחול כהה או הוסף לוגו"
              className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <button
              onClick={handleEdit}
              disabled={isEditing || !editPrompt}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {isEditing ? 'מעבד...' : 'עדכן'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetPreview;

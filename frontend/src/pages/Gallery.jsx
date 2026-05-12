import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Camera } from "lucide-react";
import { api, BACKEND_URL } from "@/lib/api";

export default function Gallery() {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/photos/public", { params: { limit: 24 } })
      .then(({ data }) => setPhotos(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen pt-28 pb-16 px-6 md:px-12" data-testid="gallery-page">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="label-mono mb-3">Community</div>
          <h1 className="text-4xl md:text-5xl font-display tracking-tight">Latest moments</h1>
          <p className="text-muted-foreground mt-3 max-w-lg mx-auto">A few of the most recent photostrips made with LiCoWa. Make yours next.</p>
        </div>

        {loading ? (
          <div className="text-center py-20 text-muted-foreground">Loading...</div>
        ) : photos.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground mb-4">No photos yet. Be the first!</p>
            <Link to="/start" className="inline-flex items-center gap-2 h-11 px-5 rounded-full gradient-bg text-white text-sm font-medium">
              <Camera className="w-4 h-4" /> Start booth
            </Link>
          </div>
        ) : (
          <div className="columns-2 md:columns-3 lg:columns-4 gap-4 [&>*]:mb-4">
            {photos.map((p, i) => (
              <motion.a
                key={p.id}
                href={`/share/${p.share_token}`}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className="block break-inside-avoid rounded-2xl overflow-hidden border hover:-translate-y-1 transition-transform"
                data-testid={`gallery-item-${i}`}
              >
                <img
                  src={`${BACKEND_URL}/api/share/${p.share_token}/file`}
                  alt="strip"
                  className="w-full h-auto"
                  loading="lazy"
                />
              </motion.a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

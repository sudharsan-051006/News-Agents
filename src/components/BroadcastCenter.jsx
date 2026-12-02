import React from "react";
import NewsBulletinPlayer from "./NewsBulletinPlayer";

export default function BroadcastCenter({ initialVideoId = null }) {
  return (
    <div style={{ width: "100%" }}>
      <NewsBulletinPlayer initialVideoId={initialVideoId} />
    </div>
  );
}

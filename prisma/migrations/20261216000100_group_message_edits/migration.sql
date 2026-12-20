-- Editing group messages: when a message was edited, and the text it had before.
ALTER TABLE "GroupMessage" ADD COLUMN "editedAt" TIMESTAMP(3);

CREATE TABLE "GroupMessageEdit" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "previousBody" TEXT NOT NULL,
    "editedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GroupMessageEdit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GroupMessageEdit_messageId_editedAt_idx" ON "GroupMessageEdit"("messageId", "editedAt");

ALTER TABLE "GroupMessageEdit" ADD CONSTRAINT "GroupMessageEdit_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "GroupMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

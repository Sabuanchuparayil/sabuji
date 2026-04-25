-- InboxThread / InboxMessage for Social Inbox (Meta comments, DMs, mentions)

CREATE TABLE "social"."InboxThread" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "externalThreadId" TEXT NOT NULL,
    "participantName" TEXT,
    "participantId" TEXT,
    "participantAvatar" TEXT,
    "threadType" TEXT NOT NULL DEFAULT 'comment',
    "publishJobId" TEXT,
    "clientId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InboxThread_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "social"."InboxMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "externalId" TEXT,
    "text" TEXT,
    "mediaUrl" TEXT,
    "senderName" TEXT,
    "senderId" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboxMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InboxThread_connectionId_externalThreadId_key" ON "social"."InboxThread"("connectionId", "externalThreadId");

CREATE INDEX "InboxThread_clientId_status_idx" ON "social"."InboxThread"("clientId", "status");

CREATE INDEX "InboxThread_connectionId_idx" ON "social"."InboxThread"("connectionId");

CREATE INDEX "InboxMessage_threadId_idx" ON "social"."InboxMessage"("threadId");

ALTER TABLE "social"."InboxThread" ADD CONSTRAINT "InboxThread_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "social"."PlatformConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "social"."InboxThread" ADD CONSTRAINT "InboxThread_publishJobId_fkey" FOREIGN KEY ("publishJobId") REFERENCES "social"."PublishJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "social"."InboxMessage" ADD CONSTRAINT "InboxMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "social"."InboxThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

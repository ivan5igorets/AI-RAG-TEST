import { Module } from "@nestjs/common";
import { VectorStoreModule } from "../vector-store/vector-store.module";
import { RagController } from "./rag.controller";
import { RagService } from "./rag.service";

@Module({
  imports: [VectorStoreModule],
  controllers: [RagController],
  providers: [RagService],
  exports: [RagService],
})
export class RagModule {}

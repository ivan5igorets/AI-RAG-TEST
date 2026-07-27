import { Body, Controller, Post } from "@nestjs/common";
import { IndexDocumentDto } from "./dto/index-document.dto";
import { SearchNotesDto } from "./dto/search-notes.dto";
import { RagService } from "./rag.service";

@Controller("rag")
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post("documents")
  indexDocument(@Body() dto: IndexDocumentDto) {
    return this.ragService.indexDocument(dto);
  }

  @Post("search")
  search(@Body() dto: SearchNotesDto) {
    return this.ragService.search(dto.query, dto.topK);
  }
}

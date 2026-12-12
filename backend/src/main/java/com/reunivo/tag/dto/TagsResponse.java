package com.reunivo.tag.dto;

import com.reunivo.tag.entity.Tag;
import java.util.List;

/** { tags } */
public record TagsResponse(List<Tag> tags) {
}

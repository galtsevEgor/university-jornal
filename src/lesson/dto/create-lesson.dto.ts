import { IsInt, IsString } from 'class-validator';

export class CreateLessonDto {
  @IsString()
  dayId: string;

  @IsInt()
  position: number;
}
